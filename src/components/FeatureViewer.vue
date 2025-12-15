<script setup>
import { ref, computed } from 'vue';
import ArcGISMap from './ArcGISMap.vue'; 

const props = defineProps({
    layerId: {
        type: [Number, String],
        required: true
    },
    featureData: {
        type: Object, 
        required: true,
        validator: (value) => {
            return value && Array.isArray(value.features);
        }
    },
    allLayerData: {
        type: Array,
        default: () => [] 
    }
});

const emit = defineEmits(['feature-selected']);

const selectedObjectId = ref(null);

const mergedFeatures = computed(() => {
    return props.featureData.features || [];
});
 
const geometryFeaturesCount = computed(() => {
    return mergedFeatures.value.filter(f => f.geometry).length;
});

// 安全地獲取幾何類型以供顯示
const featureGeometryType = computed(() => {
    if (props.featureData.geometryType) return props.featureData.geometryType;
    
    const firstFeature = props.featureData.features?.[0];
    if (firstFeature?.geometry?.type) return firstFeature.geometry.type;

    return '未知/無類型';
});


const handleFeatureSelect = (objectId) => {
    // 只有在選擇了不同的物件時才發送事件和更新狀態
    // 允許重新點擊選中的物件來取消選擇 (將其設置為 null)
    if (selectedObjectId.value === objectId) {
        selectedObjectId.value = null;
        emit('feature-selected', null);
    } else {
        selectedObjectId.value = objectId;
        emit('feature-selected', objectId); 
    }
};

const isSelectable = (feature, objectId) => {
    // 只有當有 OBJECTID 且有幾何數據時才可選
    return objectId !== undefined && feature.geometry;
};

// 列表項樣式類別計算
const getListItemClass = (feature, objectId) => {
    const isSelected = objectId !== undefined && objectId === selectedObjectId.value;
    const selectable = isSelectable(feature, objectId);

    return {
        'list-item': true,
        'is-selected': isSelected,
        'is-selectable': selectable,
        'is-unselectable': !selectable,
        'has-geometry': feature.geometry
    };
};
</script>

<template>
    <div class="viewer-container">
        
        <!-- 左側地圖 -->
        <div class="map-wrapper">
            <ArcGISMap
                :features="mergedFeatures" 
                :selected-object-id="selectedObjectId" 
                @feature-selected="handleFeatureSelect"
            />
        </div>
        
        <!-- 右側清單 -->
        <div class="list-panel">
            
            <div class="selected-id-display">
                當前選中 ID: 
                <span :class="{'text-blue-500': selectedObjectId !== null, 'text-gray-500': selectedObjectId === null}">
                    {{ selectedObjectId === null ? '無' : selectedObjectId }}
                </span>
            </div>
            
            <h4 class="list-header">
                圖徵屬性列表 
                <span class="text-sm font-normal text-gray-500">
                    (有幾何: {{ geometryFeaturesCount }} 筆)
                </span>
            </h4>
            
            <div class="feature-list-wrapper">
                
                <div 
                    v-for="(feature, index) in mergedFeatures"
                    :key="feature.attributes.OBJECTID || index" 
                    :class="getListItemClass(feature, feature.attributes.OBJECTID)"
                    @click="
                        isSelectable(feature, feature.attributes.OBJECTID) && 
                        handleFeatureSelect(feature.attributes.OBJECTID)
                    " 
                >
                    <span class="attr-label">OBJECTID:</span> 
                    {{ feature.attributes.OBJECTID || 'N/A' }} 
                    
                    <template v-if="!feature.attributes.OBJECTID || ! feature.geometry">
                        <span class="unselectable-text">(不可選或無效幾何)</span>
                    </template>
                    <br/>
                    
                    <span class="attr-label">名稱:</span>
                    {{feature.attributes.NUM || feature.attributes.pipe_name || '無標籤'}}
                    <br/>
                    
                    <span class="unselectable-text text-xs">幾何類型: {{ featureGeometryType }}</span> 
                </div>
                
                <p v-if="mergedFeatures.length === 0" class="hint-text">
                    此圖層沒有任何圖徵數據。
                </p>

            </div> 
        </div>
    </div> 
</template>

<style scoped>
/* --- 佈局樣式 --- */
.viewer-container {
    width: 100%; 
    height: 90%; /* 確保在 App.vue 容器內有足夠高度 */
    display: flex; 
    gap: 20px;
    background: white;
    border-radius: 8px;
    padding: 15px;
}

.map-wrapper {
    flex-grow: 1; 
    min-height: 600px; /* 最小高度，防止地圖太小 */
}

.list-panel {
    width: 350px; /* 稍微放大列表寬度 */
    padding: 10px; 
    border-left: 1px solid #eee;
    display: flex;
    flex-direction: column;
}

.selected-id-display {
    padding: 10px;
    border: 1px solid #ccc;
    border-radius: 4px;
    margin-bottom: 15px;
    background-color: #f9f9f9;
}

.list-header {
    margin-top: 0;
    margin-bottom: 10px;
}

.feature-list-wrapper {
    flex-grow: 1; /* 讓列表佔滿剩餘空間 */
    overflow-y: auto; 
    padding: 10px; 
    border: 1px solid #ccc; 
    border-radius: 4px;
    background-color: #fff;
}

/* --- 列表項樣式 --- */
.list-item {
    border-bottom: 1px dotted #e0e0e0;
    padding: 8px 10px;
    font-size: 0.95em;
    transition: background-color 0.1s, transform 0.1s;
}

.list-item.is-selectable {
    cursor: pointer;
    color: #333;
}

.list-item.is-selectable:hover {
    background-color: #eaf6ff; 
    transform: translateY(-1px);
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
}

.list-item.is-selected {
    background-color: #cce0ff; /* 較淺的藍色背景 */
    font-weight: bold;
    color: #004d99;
    border-left: 4px solid #007bff;
}

.list-item.is-unselectable {
    cursor: default;
    background-color: #fafafa;
    color: #999;
}

.attr-label {
    font-weight: bold;
    color: #555;
}

.unselectable-text {
    font-size: 0.8em;
    color: #a0a0a0;
}

.hint-text {
    color: #999;
    padding: 10px;
}
</style>