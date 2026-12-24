# GitHub 上线与 Topics 配置说明

确认本地文件无误后，选择要发布到的 GitHub 账号（例如 `l0vest0rm` 或 `aczure-ops`）执行以下命令推送并配置 SEO Topics：

```bash
cd /Users/mavin/Documents/ChatGPT/R2D/global-ai-pricing-radar

# 1. 创建公开仓库并推送 main 分支（将 l0vest0rm 替换为目标账号或组织名）
gh repo create l0vest0rm/global-ai-pricing-radar \
  --public \
  --source=. \
  --remote=origin \
  --push \
  --description "全球 AI 订阅官方区价与匿名代充行情雷达（ChatGPT Plus/Pro/Business, Claude Pro/Max/Ultra, Gemini Ultra 汇率对比与避坑）"

# 2. 设置 Homepage 与高意图搜索 Topics
gh repo edit l0vest0rm/global-ai-pricing-radar \
  --homepage "https://ping4u.cc/market/official-prices" \
  --add-topic chatgpt-plus \
  --add-topic claude-max \
  --add-topic gemini-ultra \
  --add-topic ai-pricing \
  --add-topic gpt-daichong \
  --add-topic openai \
  --add-topic anthropic \
  --add-topic ping4u

# 3. 当 ping4u.cc/api/public/seo-summary.json 部署上线后，可手动触发一次 Actions 刷新快照
gh workflow run refresh.yml --repo l0vest0rm/global-ai-pricing-radar
```
