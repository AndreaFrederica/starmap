# cross/ 目录

每个子智能体把跨作品资料写到 `cross/<作品>-<主题>.md`。格式：

```
## <主题>
- 事实：
- 来源：<URL>
- 定位：
- 可用于：<作品/系统 ID>
- 可信度：official|game|community|estimate
```

协调者用 `node audit/merge-cross.mjs` 合并到 `../CROSS-WORK.md`。
