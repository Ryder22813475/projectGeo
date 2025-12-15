<script setup>
import { computed, watchEffect } from 'vue';
import { useArcGISFeatureServiceData } from '../useArcGISFeatureServiceData.js';
import FeatureViewer from './FeatureViewer.vue';

// 引入數據狀態管理 Hook
const { 
    allLayerData, 
    selectedLayerId, 
    currentLayerFeatures, 
    currentLayer,
    isLoading, 
    error,
    setSelectedLayerId 
} = useArcGISFeatureServiceData();

// 響應式地判斷當前是否處於加載中
const isProcessing = computed(() => isLoading.value);

// 響應式地判斷是否已成功載入圖層列表
const isLayerListLoaded = computed(() => Array.isArray(allLayerData.value) && allLayerData.value.length > 0);

// 當圖層列表載入成功且有數據時，觸發第一個圖層的圖徵數據加載
watchEffect(() => {
    // 確保 allLayerData 是一個陣列且有內容
    if (isLayerListLoaded.value && selectedLayerId.value !== null) {
        // 首次加載或 selectedLayerId 變更時，Hook 內部會自動調用 fetchLayerFeatures
        // 這裡不需要額外的邏輯，只需確保setSelectedLayerId在App初始化時被調用即可 (已在Hook內部處理)
    }
});

/**
 * 處理圖層選擇變更
 * @param {Event} event 
 */
const handleLayerChange = (event) => {
    const newId = parseInt(event.target.value);
    setSelectedLayerId(newId);
};

// 處理地圖或列表點擊選中圖徵
const handleFeatureSelected = (objectId) => {
    console.log(`圖層 ${selectedLayerId.value}`);
    // 這裡可以加入其他邏輯，例如更新全域狀態或日誌記錄
};

</script>

<template>
    <div class="pipe-layer-list-container">
        
        <!-- 頂部控制面板 -->
        <div class="control-panel">
            <h3 class="panel-title">圖層選擇</h3>
            
            <div class="select-wrapper">
                <label for="layer-select" class="select-label">選擇管線圖層:</label>
                <select 
                    id="layer-select" 
                    :value="selectedLayerId"
                    :disabled="isProcessing || !isLayerListLoaded"
                    @change="handleLayerChange"
                    class="layer-select-dropdown"
                >
                    <option v-if="!isLayerListLoaded" :value="null" disabled>
                        {{ isProcessing ? '載入中...' : (error ? '載入失敗' : '無可用圖層') }}
                    </option>
                    <option 
                        v-for="layer in allLayerData" 
                        :key="layer.id" 
                        :value="layer.id"
                    >
                        {{ layer.name }} (ID: {{ layer.id }})
                    </option>
                </select>
            </div>

            <p v-if="isProcessing && currentLayer" class="status-message loading">
                <span class="spinner"></span> 正在載入圖徵數據 ({{ currentLayer.name }})...
            </p>
            <p v-if="error" class="status-message error">
                錯誤: {{ error }}
            </p>
        </div>
        
        <!-- 圖徵查看器 (地圖和列表) -->
        <div v-if="isLayerListLoaded && currentLayer" class="viewer-area">
            <FeatureViewer 
                :layer-id="selectedLayerId"
                :feature-data="currentLayerFeatures"
                :all-layer-data="allLayerData"
                @feature-selected="handleFeatureSelected"
            />
        </div>
        <div v-else class="initial-message">
             請等待圖層列表載入，或檢查 API 連線。
        </div>

    </div>
</template>

<style scoped>
.pipe-layer-list-container {
    padding: 20px;
    background-color: white;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}

.control-panel {
    margin-bottom: 20px;
    padding: 15px;
    border-bottom: 2px solid #eef;
}

.panel-title {
    color: #007bff;
    margin-top: 0;
    margin-bottom: 15px;
}

.select-wrapper {
    display: flex;
    align-items: center;
    gap: 15px;
}

.select-label {
    font-weight: 500;
    color: #333;
}

.layer-select-dropdown {
    padding: 8px 12px;
    border: 1px solid #ccc;
    border-radius: 4px;
    font-size: 1rem;
    cursor: pointer;
    background-color: #f8f8f8;
    transition: border-color 0.2s;
}

.layer-select-dropdown:focus {
    border-color: #007bff;
    outline: none;
    box-shadow: 0 0 0 2px rgba(0, 123, 255, 0.25);
}

.layer-select-dropdown:disabled {
    cursor: not-allowed;
    background-color: #eee;
    color: #666;
}

.status-message {
    margin-top: 15px;
    padding: 10px;
    border-radius: 4px;
}

.status-message.loading {
    background-color: #e6f7ff;
    color: #007bff;
    display: flex;
    align-items: center;
}

.status-message.error {
    background-color: #ffe6e6;
    color: #ff0000;
}

.spinner {
    border: 3px solid rgba(0, 123, 255, 0.1);
    border-top-color: #007bff;
    border-radius: 50%;
    width: 14px;
    height: 14px;
    animation: spin 1s linear infinite;
    margin-right: 8px;
}

@keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
}

.initial-message {
    padding: 30px;
    text-align: center;
    color: #999;
    font-size: 1.1rem;
    border: 1px dashed #ccc;
    border-radius: 4px;
}

.viewer-area {
    margin-top: 20px;
    height: 70vh; /* 給予查看器足夠的高度 */
    min-height: 500px;
}
</style>