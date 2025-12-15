<script setup>
import { ref, onMounted, onUnmounted, watch, shallowRef } from 'vue'; // 🚨 導入 shallowRef

// --- 1. Prop & Emits 定義 ---
const props = defineProps({
    features: { type: Array, required: true },
    selectedObjectId: { type: [Number, String, null], default: null },
});
const emit = defineEmits(['feature-selected']); 

// --- 2. 響應式狀態 (State) ---
const mapDiv = ref(null);
// 🚨 將核心 ArcGIS 實例改為使用 shallowRef
const viewRef = shallowRef(null);
const graphicsLayerRef = shallowRef(null);
const GraphicModule = shallowRef(null); 
const PopupTemplateModule = shallowRef(null);
const clickHandlerRef = shallowRef(null); 
const isMapReady = ref(false);

// --- 3. 符號輔助函數 (Symbol Helpers) ---
const createHighlightSymbol = (geometryType) => {
    // 確保高亮符號與類型匹配
    switch (geometryType) {
        case 'point': return { type: "simple-marker", style: "circle", color: [255, 255, 0, 1], size: 10, outline: { color: [0, 0, 0, 1], width: 2 } };
        case 'polyline': return { type: "simple-line", color: [255, 255, 0, 1], width: 6 };
        case 'polygon': return { type: "simple-fill", color: [255, 255, 0, 0.4], outline: { color: [255, 255, 0, 1], width: 3 } };
        default: return { type: "simple-line", color: [255, 0, 0, 1], width: 3 }; 
    }
};

const createDefaultSymbol = (geometryType) => {
    // 確保預設符號與類型匹配
    switch (geometryType) {
        case 'point': return { type: "simple-marker", style: "circle", size: 6, color: [0, 119, 190, 0.8], outline: { color: [255, 255, 255, 0.8], width: 1 } };
        case 'polyline': return { type: "simple-line", color: [0, 119, 190, 0.8], width: 2 };
        case 'polygon': return { type: "simple-fill", color: [0, 119, 190, 0.5], outline: { color: [0, 119, 190, 1], width: 1 } };
        default: return { type: "simple-marker", size: 6 }; 
    }
};

// --- 4. 生命週期鉤子 (Lifecycle Hooks) ---

onMounted(() => {
    // 關鍵修正：使用 window.require 繞過 Vite 的 AMD 模塊解析器
    if (typeof window.require === 'undefined') {
        console.error("ArcGIS JS API 腳本未載入 (window.require 未定義)。請檢查 index.html。");
        return;
    }
    
    window.require([
        "esri/Map", "esri/views/MapView", "esri/layers/GraphicsLayer",
        "esri/Graphic", "esri/PopupTemplate",
        "esri/geometry/Extent" 
    ], (Map, MapView, GraphicsLayer, Graphic, PopupTemplate) => {
        
        if (!Map || !MapView) {
            console.error("ArcGIS 核心模組載入失敗，無法初始化地圖。");
            return;
        }

        // 🚨 設置 shallowRef 的值
        GraphicModule.value = Graphic;
        PopupTemplateModule.value = PopupTemplate; 

        // 創建地圖和圖層
        const map = new Map({ basemap: "topo-vector" }); 
        const graphicsLayer = new GraphicsLayer({ title: "圖徵數據", listMode: "hide" });
        map.add(graphicsLayer);
        graphicsLayerRef.value = graphicsLayer; // 🚨 設置 shallowRef 的值

        // 創建 View
        const view = new MapView({
            container: mapDiv.value, 
            map: map,
            center: [121.745, 25.135], // 預設中心點 (臺灣附近)
            zoom: 14
        });
        viewRef.value = view; // 🚨 設置 shallowRef 的值

        view.when(() => {
            isMapReady.value = true;
        });
        
        // 點擊事件處理
        const clickHandler = view.on("click", (event) => {
            view.hitTest(event).then((response) => {
                const results = (response.results || []).filter(
                    (result) => result.graphic && result.graphic.layer === graphicsLayerRef.value.value // 🚨 訪問 shallowRef
                );
                
                if (results.length) {
                    const hitGraphic = results[0].graphic;
                    const hitObjectId = hitGraphic.attributes.OBJECTID;
                    emit('feature-selected', hitObjectId); 
                } else {
                    emit('feature-selected', null);
                }
            });
        });
        clickHandlerRef.value = clickHandler; // 🚨 設置 shallowRef 的值
    });
});

onUnmounted(() => {
    if (clickHandlerRef.value) {
        clickHandlerRef.value.remove();
        clickHandlerRef.value = null;
    }
    if (viewRef.value) {
        viewRef.value.destroy();
        viewRef.value = null;
    }
});

// --- 5. 監聽器 (Watchers) ---

// 監聽 features 變化：渲染圖徵並縮放
watch([() => props.features, isMapReady], () => {
    const currentFeatures = props.features; 
    
    if (!isMapReady.value || !viewRef.value || !graphicsLayerRef.value || !GraphicModule.value) {
        if (graphicsLayerRef.value) graphicsLayerRef.value.value.removeAll(); // 🚨 訪問 shallowRef 的值
        return;
    }
    
    const view = viewRef.value;
    const graphicsLayer = graphicsLayerRef.value;
    const Graphic = GraphicModule.value;
    const PopupTemplate = PopupTemplateModule.value; 

    graphicsLayer.removeAll();

    let allGeometries = [];

    currentFeatures.forEach(f => {
        // 確保幾何數據是有效物件
        if (!f.geometry || !f.attributes) return;
        
        // 嘗試自動識別幾何類型 (如果 API 數據格式不標準)
        if (!f.geometry.type) {
            if (f.geometry.paths) {
                f.geometry.type = "polyline";
            } else if (f.geometry.rings) {
                f.geometry.type = "polygon";
            } else if (f.geometry.x !== undefined && f.geometry.y !== undefined) {
                f.geometry.type = "point";
            } else {
                return; // 跳過無法識別的圖徵
            }
        }
        
        // 確保空間參考 (假設為 TWD97/TM2 zone 6)
        if (!f.geometry.spatialReference) {
            f.geometry.spatialReference = { wkid: 3826 }; 
        }

        const popupTemplate = new PopupTemplate({
            title: `圖徵 ID: {OBJECTID}`,
            content: [{
                type: "fields",
                fieldInfos: Object.keys(f.attributes)
                    .filter(key => key !== 'Shape__Length' && key !== 'OBJECTID')
                    .map(key => ({ fieldName: key, label: key, visible: true }))
            }]
        });
        
        const graphic = new Graphic({
            geometry: f.geometry,
            attributes: f.attributes,
            symbol: createDefaultSymbol(f.geometry.type), 
            popupTemplate: popupTemplate
        });

        graphicsLayer.add(graphic);
        allGeometries.push(graphic.geometry);
    });

    // 縮放到所有圖徵
    if (allGeometries.length > 0) {
        // 使用 view.when(() => ...) 確保 view 準備好
        view.when(() => {
            view.goTo(allGeometries, { duration: 800 })
                .catch((error) => {
                    if (error.name !== "view:goto-interrupted") {
                        console.warn("縮放錯誤", error);
                    }
                });
        });
    }
}, { immediate: true }); 


// 監聽 selectedObjectId 變化：高亮圖徵
watch([() => props.selectedObjectId, isMapReady], () => {
    const view = viewRef.value;
    const graphicsLayer = graphicsLayerRef.value;
    const currentSelectedId = props.selectedObjectId; 

    if (!isMapReady.value || !view || !graphicsLayer) return;

    view.closePopup();

    if (currentSelectedId === null) {
        // 取消所有高亮
        graphicsLayer.graphics.forEach((graphic) => {
            graphic.symbol = createDefaultSymbol(graphic.geometry?.type || 'point');
        });
        return;
    }

    // 尋找選中的圖形
    const selectedGraphic = graphicsLayer.graphics.find((g) =>
        g.attributes && g.attributes.OBJECTID === currentSelectedId
    );
    
    if (selectedGraphic) {
        // 重設所有圖徵的符號，並高亮選中的圖徵
        graphicsLayer.graphics.forEach((graphic) => {
            const geometryType = graphic.geometry?.type || 'point';
            graphic.symbol = (graphic === selectedGraphic) 
                ? createHighlightSymbol(geometryType) 
                : createDefaultSymbol(geometryType);
        })
        
        // 縮放並開啟彈窗
        view.goTo(selectedGraphic, { duration: 500 });

        view.openPopup({
            features: [selectedGraphic],
            location: selectedGraphic.geometry.extent?.center || selectedGraphic.geometry
        })
    } 
});
</script>

<template>
    <div ref="mapDiv" class="arcgis-map-container">
        <div v-if="!isMapReady" class="loading-overlay">
            地圖初始化中... 請確認 index.html 已載入 ArcGIS 腳本。
        </div>
    </div>
</template>

<style scoped>
.arcgis-map-container {
    width: 100%;
    height: 100%; 
    position: relative;
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}
.loading-overlay {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: rgba(240, 240, 240, 0.9);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 10;
    color: #333;
    font-size: 1.2rem;
    font-weight: 500;
}
</style>