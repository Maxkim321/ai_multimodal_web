<template>
    <div>
        <div class="floating-buttons">
            <button class="floating-btn user-btn" title="我的提示词" @click="togglePromptsPanel">
                <el-icon>
                    <User />
                </el-icon>
            </button>
            <button class="floating-btn help-btn" title="我的问答" @click="showQAModal">
                <el-icon>
                    <QuestionFilled />
                </el-icon>
            </button>
        </div>

        <!-- 问答模态框 -->
        <QAModal :visible="showQA" @update:visible="showQA = $event"
            @refresh-collect-status="handleRefreshCollectStatus" />
    </div>
</template>

<script setup>
import { ref } from 'vue'
import QAModal from './QAModal.vue'

// Emits
const emit = defineEmits(['toggle-prompts-panel', 'refresh-collect-status'])

// 问答模态框状态
const showQA = ref(false)

const togglePromptsPanel = () => {
    emit('toggle-prompts-panel')
}

const showQAModal = () => {
    showQA.value = true
}

// 处理收藏状态刷新
const handleRefreshCollectStatus = (responseIds) => {
    emit('refresh-collect-status', responseIds)
}
</script>

<style lang="scss" scoped>
.floating-buttons {
    position: fixed;
    right: 24px;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    flex-direction: column;
    gap: 0;
    background: rgba(255, 255, 255, 0.8);
    backdrop-filter: blur(10px);
    border-radius: 10px;
    box-shadow: 0px 10px 15px -3px rgba(0, 0, 0, 0.1), 0px 4px 6px -4px rgba(0, 0, 0, 0.1);

    .floating-btn {
        width: 60px;
        height: 60px;
        border: none;
        background: transparent;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.3s ease;

        &:first-child {
            border-radius: 10px 10px 0 0;
        }

        &:last-child {
            border-radius: 0 0 10px 10px;
        }

        .el-icon {
            font-size: 16px;
            color: #000000;
        }

        &:hover {
            background: #F9FAFB;
        }
    }
}
</style>
