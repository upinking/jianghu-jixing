# 江湖纪行

江湖纪行是一张以金庸小说剧情为线索的互动地图，可按年份查剧情、看门派分布和探索人物关系。[在线体验](https://jianghu.upinking.top/)

## 本地运行

双击 `index.html` 可以打开网站。也可以在仓库根目录启动静态服务器，再访问本地网页。[本地预览](http://127.0.0.1:8911/)

```sh
python3 -m http.server 8911 --bind 127.0.0.1
```

- **山河长卷**　首页可按年代寻访剧情、翻看人物小传和交游、浏览作品目录，也能随机打开一段剧情。选中的事件和人物可直达地图与完整图谱，动效跟随系统的「减少动态效果」设置。
- **剧情地图**　使用「江山时序」原版地图、年份轨道和侧栏，沿用随年份切换的疆域及行政区划。侧栏和搜索可浏览 12 部小说的 292 条事件，116 条带可标注地点。公元前 403 年以前的《越女剑》事件使用地形作为参照。
- **人物关系**　使用「江湖谱」原版画布，打开时从射雕、神雕人物相连的区域开始浏览，重置视图可展开全图。支持搜索、筛选、人物资料和 PNG 名片。画布、数据、字体和名片均在浏览器本地运行。

## 修改内容

- `events.js` 保存作品和事件。可直接在 `events` 数组增加条目，使用作品 ID 将它关联到 `books`。同年条目按文件里的先后顺序播放。
- `app.js` 处理剧情地图和人物关系的站内切换。`atlas/js/atlas_wuxia.js` 将武侠事件接入原版地图，`atlas/css/wuxia.css` 保存本站增加的样式。
- 「图层 → 武林门派」随当前年份和作品筛选显示地点。数据在 `atlas/js/wuxia_sect_data.js`，连到有坐标的剧情事件或可参照的地标。区间表示小说编年里的展示范围。集会、分舵及虚构地点的说明可点图钉查看。
- `relations/` 包含人物数据、图谱、搜索、人物详情及名片。

## 地图资料来源

剧情地图基于 DeanChensj 的[江山时序 Jiangshan Atlas](https://github.com/DeanChensj/jiangshan-map)，采用[原版提交 `8c3b7b2`](https://github.com/DeanChensj/jiangshan-map/tree/8c3b7b2018fb075644ea600cd9a8dfe7b548da89)。源码、自行整理的疆域和一级政区采用 GPL-3.0，许可文本见 `atlas/LICENSE.txt`。地形晕渲基于 SRTM、GMTED2010、ETOPO1，古琴录音来自 Wikimedia Commons。[原项目数据来源与授权](https://github.com/DeanChensj/jiangshan-map/blob/main/README_ZH.md#数据来源与授权)

本仓库对应公网部署版，包括历史疆域、一级政区及武林门派。郡、州、府级边界和现代省界受来源许可限制，公开版省略这两类数据。[CHGIS V6 数据声明](https://chgis.fas.harvard.edu/data/chgis/v6/) · [DataV GeoAtlas 数据来源](https://help.aliyun.com/zh/datav/datav-7-0/user-guide/datav-geoatlas-widgets/)

地图许可和项目出处可在站内查看。[资料来源与许可](https://jianghu.upinking.top/sources) · [GNU GPL-3.0 正文](atlas/LICENSE.txt)

## 剧情资料来源

新增情节参考《金庸小说年代表》，以简体中文重新概述。原始编年由金庸茶馆的多明戈整理，PTT 网友 nbmi 汇成表格。年份用于排列小说情节，月日沿用年表记法。早期射雕三部曲条目保留世纪新修版回目。[《金庸小说年代表》](https://jchu.cc/2024/08/16-timeline.html) · [PTT 编年表说明](https://www.ptt.cc/bbs/JinYong/M.1723143529.A.D3A.html) · [《射雕英雄传》出版资料](https://www.ylib.com/activity/YLib2026/book-info.asp?itemNo=D7B0C) · [《神雕侠侣》出版资料](https://m.ylib.com/book/D6071) · [《倚天屠龙记》出版资料](https://m.ylib.com/book/D7B0G)

门派地点综合原著情节和地标资料，小说中的道场以相应的山域或城区示意。丐帮等流动势力标出有明确线索的集会地点。[《笑傲江湖》五岳并派](https://taichunggov.ebook.hyread.com.tw/bookDetail.jsp?id=144809) · [祖庵重阳宫](https://xiancyg.cn/h-about.html) · [武当山](https://whc.unesco.org/en/list/705) · [峨眉山](https://whc.unesco.org/zh/list/779) · [北岳恒山](https://www.hunyuan.gov.cn/hyxrmzfz/sqglzrhj/202305/6af9da71754040b1afcb10f1d07007da.shtml) · [崆峒山](https://wlj.pingliang.gov.cn/xwdt/plwlxx/art/2025/art_c00c8465983942f2972cbba16429103e.html)

擒鳌拜、尼布楚议约等条目同时注明有据可查的历史年份。地点有可靠线索时才添加地图标记，虚构地点若有明确区域线索，可标出示意位置。位置待考的事件仍可在列表和时间轴查看。[故宫博物院·康熙擒鳌拜](https://www.dpm.org.cn/court/event/162313.html) · [故宫博物院·康熙年表](https://www.dpm.org.cn/court/lineage/226256.html) · [故宫博物院·乾隆年表](https://www.dpm.org.cn/court/lineage/226263.html) · [澎湖国家公园可行性评估](https://www.nlma.gov.tw/filesys/file/rp6/110032518b.pdf)

## 人物资料来源

人物数据和画布组件来自 Stephninja 的「江湖谱」固定提交 [57d5dac](https://github.com/stephninja028-creator/Jinyong_network-map/tree/57d5dac7f98dcaa6a16e286f23369e731187e979)。默认打开全览，作品选择可以浏览 14 部书。快照包含 382 个人物节点及 649 条可绘制关系。上游 3 条缺少人物节点的关系保存在数据文件的来源字段中。

需要重建同一份数据快照时，可以运行 `node --experimental-vm-modules relations/import-data.mjs`（Node.js 22.13 或更新版本）。日常打开网页直接读取已保存的本地数据。

画布源码在 `relations/original/GraphCanvas.tsx`，`bridge.tsx` 将原版 React 和 D3 组件接入本站。修改画布后，在 `relations/original/` 运行 `npm ci` 和 `npm run build` 可重新生成本地使用的 `graph.js`。字体保留 SIL OFL 授权文件。
