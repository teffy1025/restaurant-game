#!/bin/bash
# 雙擊即可把遊戲最新進度同步到 GitHub
cd "$(dirname "$0")"

echo "═══════════════════════════════════"
echo "  🍜 我的餐廳 — 同步到 GitHub"
echo "═══════════════════════════════════"
echo ""

# 先拉遠端（避免多台電腦編輯時衝突）
git pull --rebase origin main 2>/dev/null

# 有變更才提交
if [[ -n "$(git status --porcelain)" ]]; then
    git add -A
    git commit -m "更新：$(date '+%Y-%m-%d %H:%M')"
    echo "✅ 已提交本次變更"
else
    echo "ℹ️  沒有新變更，直接檢查推送"
fi

if git push -u origin main; then
    echo ""
    echo "🎉 同步完成！ https://github.com/Roy-cheng-wq/restaurant-game"
else
    echo ""
    echo "⚠️  推送失敗。若是第一次使用，請依畫面提示輸入："
    echo "   Username: 你的 GitHub 帳號 (Roy-cheng-wq)"
    echo "   Password: Personal Access Token（不是登入密碼）"
    echo "   Token 申請： https://github.com/settings/tokens"
fi

echo ""
read -p "按 Enter 關閉視窗..."
