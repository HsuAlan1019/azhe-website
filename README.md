# 阿晢在淡水網站（永久版）

顧客版＋管理員版，後台可改所有資料，貼永慶短網址自動匯入物件。
零依賴 Node.js，不用安裝任何套件，程式完全屬於你，不依賴 Muse。

## 推薦部署：Render 免費方案（最簡單）

1. 註冊 GitHub（github.com），把這個資料夾上傳成一個 repository（Private 也可以）。
2. 註冊 Render（render.com），用 GitHub 帳號登入。
3. New → Web Service → 選你的 repository。
4. 設定：Build Command 留空，Start Command 填 `node server.js`，Instance Type 選 Free。
5. Environment Variables 新增：`ADMIN_PASSWORD` = 你自己設的管理員密碼（不要用預設值）。
6. 按 Deploy，等幾分鐘，Render 會給你一個網址（例如 azhe-tamsui.onrender.com），這就是顧客版連結；後面加 `/admin` 是管理員版。
7. 之後改程式推上 GitHub，Render 會自動重新部署。

注意：Render 免費方案閒置約 15 分鐘會休眠，客人第一次點開要等約 30–50 秒喚醒；免費方案的檔案系統是暫時的，重新部署後後台修改可能回到 data.json 的內容。解法二選一：
- 每次改完物件，到後台「備份」下載 JSON；萬一重置，用「還原備份」救回。
- 或升級 Render Persistent Disk（每月約 1 美元起），把環境變數 `DATA_FILE` 指到磁碟路徑（例如 `/var/data/data.json`），修改就永久保存。

## 綁自己的網域（建議，比較專業也好被 AI 搜尋到）

1. 買網域：Cloudflare Registrar 或 Namecheap，.com 一年約 NT$300–400；建議名稱如 azhe-tamsui.com、azhehouse.com。
2. Render 後台 → Settings → Custom Domains → 加入你的網域，照畫面指示到網域商加一筆 CNAME 記錄。
3. 等生效後，網站就有自己的門牌，搬到任何主機都帶得走。

## 本機測試

```
ADMIN_PASSWORD=你的密碼 node server.js
```
開 http://localhost:3000 是顧客版，http://localhost:3000/admin 是管理員版。

## 使用說明

- 管理員版：登入後可改首頁、聯絡方式、服務範圍、社區、社群連結、頁尾揭露，物件新增/編輯/刪除/上架/下架/標記售出。
- 貼短網址自動匯入：後台最上方貼永慶短網址（x.ychouse.tw），自動填標題/總價/坪數/格局/樓層/路段/照片成草稿，確認後改「上架中」儲存。車位編號不抓不顯示。
- 資料都存在 data.json，備份就是複製這個檔。
