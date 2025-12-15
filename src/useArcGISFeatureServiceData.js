import { ref, computed } from 'vue';

// 假設的 ArcGIS Feature Service 根 URL
const BASE_URL = import.meta.env.VITE_FEATURE_SERVER_URL;
// 整個應用程式的全域狀態
const allLayerData = ref([]); 
const selectedLayerId = ref(null);
const isLoading = ref(false);
const error = ref(null);

// 緩存已加載的圖徵數據
const featureCache = new Map(); 

/**
 * 獲取圖層列表
 * @returns {Promise<void>}
 */
async function fetchLayerList() {
    isLoading.value = true;
    error.value = null;

    const url = `${BASE_URL}?f=json`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP 錯誤! 狀態: ${response.status}`);
        }
        const data = await response.json();
        
        if (data.layers && Array.isArray(data.layers)) {
            allLayerData.value = data.layers.map(layer => ({
                id: layer.id,
                name: layer.name,
                url: `${BASE_URL}${layer.id}`
            }));
            // 自動選擇第一個圖層作為預設
            if (allLayerData.value.length > 0 && selectedLayerId.value === null) {
                selectedLayerId.value = allLayerData.value[0].id;
            }
        } else {
            throw new Error("API 返回的圖層數據無效。");
        }

    } catch (e) {
        error.value = e.message;
        console.error("獲取圖層列表失敗:", e);
    } finally {
        isLoading.value = false;
    }
}

/**
 * 獲取特定圖層的所有圖徵數據
 * @param {number|string} layerId - 圖層 ID
 * @returns {Promise<Object>} 包含 features 陣列的物件
 */
async function fetchLayerFeatures(layerId) {
    if (featureCache.has(layerId)) {
        console.log(`圖層 ${layerId} 從緩存載入。`);
        return featureCache.get(layerId);
    }
    
    isLoading.value = true;
    error.value = null;

    const queryUrl = `${BASE_URL}/${layerId}/query?f=json&where=1%3D1&outFields=*&returnGeometry=true`;
    
    try {
        const response = await fetch(queryUrl);
        if (!response.ok) {
            throw new Error(`HTTP 錯誤! 狀態: ${response.status}`);
        }
        const data = await response.json();
        if (data.features && Array.isArray(data.features)) {
            // 緩存結果
            featureCache.set(layerId, data); 
            return data;
        } else {
            // 返回一個空的 feature set 以避免錯誤
            console.warn(`圖層 ${layerId} 返回的圖徵數據無效。`, data);
            return { features: [] };
        }

    } catch (e) {
        error.value = `獲取圖層 ${layerId} 圖徵失敗: ${e.message}`;
        console.error("獲取圖層圖徵失敗:", e);
        return { features: [] }; 
    } finally {
        isLoading.value = false;
    }
}

/**
 * 應用程式的核心 Hook
 */
export function useArcGISFeatureServiceData() {
    
    // 響應式地獲取當前選中圖層的圖徵數據
    const currentLayerFeatures = ref({ features: [] });

    // 獲取當前選中圖層的數據物件
    const currentLayer = computed(() => {
        if (selectedLayerId.value === null) return null;
        return allLayerData.value.find(l => l.id === selectedLayerId.value);
    });

    /**
     * 設置新的選中圖層 ID，並獲取其圖徵
     * @param {number|string} id 
     */
    async function setSelectedLayerId(id) {
        selectedLayerId.value = id;
        
        if (id !== null) {
            const data = await fetchLayerFeatures(id);
            currentLayerFeatures.value = data;
        } else {
            currentLayerFeatures.value = { features: [] };
        }
    }

    // 應用程式啟動時載入圖層列表
    fetchLayerList();

    return {
        allLayerData,
        selectedLayerId: computed(() => selectedLayerId.value),
        currentLayerFeatures: computed(() => currentLayerFeatures.value),
        currentLayer,
        isLoading: computed(() => isLoading.value),
        error: computed(() => error.value),
        setSelectedLayerId,
        fetchLayerFeatures // 暴露這個方法以供需要時重新加載
    };
}