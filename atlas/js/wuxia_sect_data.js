/* 年份沿用站内小说编年。区间表示有剧情线索的展示时段。 */
(() => {
  const events = new Map(window.WuxiaData.events.map(event => [event.id, event]));

  function activity(id, name, eventId, evidence) {
    const event = events.get(eventId);
    return {
      id, name, kind: "activity", site: event.place, coord: [event.lon, event.lat],
      periods: { [event.book]: [[event.year, event.year]] }, evidence
    };
  }

  window.WuxiaSectData = [
    {
      id: "shaolin", name: "少林派", site: "河南登封 · 少室山少林寺", coord: [112.94, 34.51], kind: "landmark",
      periods: { tianlong: [[1091, 1094]], yitian: [[1263, 1263], [1346, 1358]], xiaoao: [[1522, 1523]], ludingji: [[1670, 1670]] },
      evidence: "少室山之战、郭襄访少林、屠狮大会、群豪上少林和韦小宝受戒等情节。"
    },
    {
      id: "wuliang", name: "无量剑派", site: "云南景东与南涧之间 · 无量山一带", coord: [100.52, 24.60], kind: "schematic",
      periods: { tianlong: [[1091, 1091]] },
      evidence: "段誉到无量山，遇到剑派在剑湖宫比武。以山域示意剑湖宫。"
    },
    {
      id: "xingxiu", name: "星宿派", site: "青海黄河源 · 星宿海一带", coord: [97.00, 34.93], kind: "schematic",
      periods: { tianlong: [[1091, 1093]] },
      evidence: "丁春秋的门派以星宿海为活动背景，取黄河源区域示意。"
    },
    {
      id: "lingjiu", name: "灵鹫宫", site: "天山山系 · 缥缈峰", coord: [86.00, 43.15], kind: "schematic",
      periods: { tianlong: [[1083, 1094]] },
      evidence: "天山童姥和虚竹的灵鹫宫故事。缥缈峰以天山山系范围示意。"
    },
    {
      id: "dali-duan", name: "大理段氏", site: "云南大理 · 古城一带", coord: [100.17, 25.69], kind: "schematic",
      periods: { tianlong: [[1091, 1094], [1134, 1134], [1159, 1159]], shediao: [[1201, 1205]] },
      evidence: "段誉、段正淳和段智兴的故事涉及大理国都，以古城范围示意。"
    },
    {
      id: "gusu-murong", name: "姑苏慕容氏", site: "苏州太湖一带 · 燕子坞参合庄", coord: [120.35, 31.22], kind: "schematic",
      periods: { tianlong: [[1091, 1095]] },
      evidence: "燕子坞、参合庄是小说地名，取太湖水域附近示意。"
    },
    {
      id: "quanzhen", name: "全真教", site: "陕西西安鄠邑 · 祖庵重阳宫", coord: [108.49, 34.11], kind: "landmark",
      periods: { shediao: [[1200, 1225]], shendiao: [[1238, 1259]] },
      evidence: "王重阳及全真七子、杨过投师终南等情节。以终南山北麓的重阳宫作地理参照。"
    },
    {
      id: "ancient-tomb", name: "古墓派", site: "陕西终南山一带 · 活死人墓", coord: [108.95, 34.00], kind: "schematic",
      periods: { shendiao: [[1238, 1259]] },
      evidence: "杨过在活死人墓拜小龙女为师。古墓为小说场所，取终南山作区域示意。"
    },
    {
      id: "peach-island", name: "桃花岛一脉", site: "浙江舟山 · 桃花岛", coord: [122.28, 29.82], kind: "schematic",
      periods: { shediao: [[1197, 1225]], shendiao: [[1237, 1238]] },
      evidence: "黄药师的门下、郭靖上岛求亲及杨过暂居桃花岛等情节。庄院以舟山同名岛屿示意。"
    },
    {
      id: "tiezhang", name: "铁掌帮", site: "湘西泸溪至辰溪沅水段 · 铁掌山", coord: [110.20, 28.11], kind: "schematic",
      periods: { shediao: [[1223, 1223]] },
      evidence: "郭靖、黄蓉夜探铁掌峰一段提到泸溪、辰溪，取沅水流域示意。"
    },
    {
      id: "wudang", name: "武当派", site: "湖北丹江口 · 武当山", coord: [111.00, 32.40], kind: "landmark",
      periods: { yitian: [[1336, 1358]], xiaoao: [[1436, 1436], [1522, 1523]], shujianenchoulu: [[1753, 1758]] },
      evidence: "张三丰与武当弟子、冲虚道长、武当门人陆菲青等情节。"
    },
    {
      id: "emei", name: "峨眉派", site: "四川乐山 · 峨眉山", coord: [103.34, 29.55], kind: "landmark",
      periods: { yitian: [[1345, 1358]] },
      evidence: "郭襄创立峨眉一脉，灭绝师太与周芷若参与倚天主线。"
    },
    {
      id: "kongtong", name: "崆峒派", site: "甘肃平凉 · 崆峒山", coord: [106.53, 35.55], kind: "landmark",
      periods: { yitian: [[1357, 1358]] },
      evidence: "崆峒五老与七伤拳一脉参与光明顶和少林等情节。以平凉崆峒山作参照。"
    },
    {
      id: "kunlun", name: "昆仑派", site: "昆仑山脉一带 · 三圣坳", coord: [85.0, 36.0], kind: "schematic",
      periods: { yitian: [[1350, 1358]] },
      evidence: "何太冲、班淑娴所在的昆仑一脉。以昆仑山脉作大范围示意。"
    },
    {
      id: "ming", name: "明教", site: "西域昆仑一带 · 光明顶", coord: [87.00, 36.65], kind: "schematic",
      periods: { yitian: [[1322, 1358]] },
      evidence: "阳顶天在光明顶密道留下遗事，张无忌在六大派围攻时解围。落点沿用本站光明顶事件示意。"
    },
    {
      id: "huashan", name: "华山派", site: "陕西华阴 · 华山", coord: [110.09, 34.48], kind: "landmark",
      periods: { yitian: [[1357, 1358]], xiaoao: [[1496, 1496], [1521, 1527]], bixuejian: [[1633, 1644]] },
      evidence: "鲜于通一脉、岳不群与华山剑气之争、袁承志拜穆人清为师等情节。"
    },
    {
      id: "north-heng", name: "恒山派", site: "山西浑源 · 北岳恒山", coord: [113.74, 39.67], kind: "landmark",
      periods: { xiaoao: [[1522, 1523]] },
      evidence: "定闲、定逸与令狐冲接掌恒山派的情节。以北岳恒山作参照。"
    },
    {
      id: "south-heng", name: "衡山派", site: "湖南衡阳 · 南岳衡山", coord: [112.70, 27.25], kind: "landmark",
      periods: { xiaoao: [[1521, 1523]] },
      evidence: "莫大先生与刘正风一脉，参与五岳剑派的故事。"
    },
    {
      id: "songshan", name: "嵩山派", site: "河南登封 · 嵩山封禅台一带", coord: [113.04, 34.48], kind: "landmark",
      periods: { xiaoao: [[1521, 1523]] },
      evidence: "左冷禅主持嵩山大会，推动五岳并派。"
    },
    {
      id: "taishan", name: "泰山派", site: "山东泰安 · 东岳泰山", coord: [117.11, 36.25], kind: "landmark",
      periods: { xiaoao: [[1521, 1523]] },
      evidence: "天门道人所属的五岳剑派之一。"
    },
    {
      id: "qingcheng", name: "青城派", site: "四川都江堰 · 青城山一带", coord: [103.57, 30.90], kind: "schematic",
      periods: { xiaoao: [[1521, 1523]] },
      evidence: "余沧海掌管松风观。松风观以青城山域示意。"
    },
    {
      id: "changle", name: "长乐帮", site: "江苏镇江 · 总舵所在城区", coord: [119.45, 32.20], kind: "schematic",
      periods: { xiakexing: [[1582, 1586]] },
      evidence: "石中玉与长乐帮另立帮主的情节。侍剑提到总舵在镇江，取城区示意。"
    },
    {
      id: "shiliang", name: "石梁派", site: "浙江衢州 · 石梁镇", coord: [118.79, 29.02], kind: "schematic",
      periods: { bixuejian: [[1624, 1624], [1643, 1643]] },
      evidence: "夏雪宜与温家旧怨及袁承志到衢州石梁的情节。"
    },
    {
      id: "jinlong", name: "金龙帮", site: "江苏南京 · 城区", coord: [118.79, 32.06], kind: "activity",
      periods: { bixuejian: [[1642, 1643]] },
      evidence: "焦公礼与史家兄弟的争端在南京一带展开。"
    },
    {
      id: "wangwu", name: "王屋派", site: "河南济源 · 王屋山一带", coord: [112.27, 35.17], kind: "landmark",
      periods: { ludingji: [[1670, 1673]] },
      evidence: "司徒伯雷、曾柔所属门派，剧情写到王屋山联络和围剿。"
    },
    {
      id: "tiandihui", name: "天地会青木堂", site: "北京 · 城区", coord: [116.41, 39.90], kind: "activity",
      periods: { ludingji: [[1668, 1679]] },
      evidence: "韦小宝入会后青木堂在京城的活动，以城区示意。"
    },
    {
      id: "honghua-hangzhou", name: "红花会", site: "浙江杭州 · 分舵所在城区", coord: [120.16, 30.26], kind: "schematic",
      periods: { shujianenchoulu: [[1758, 1758]] },
      evidence: "陈家洛在杭州与红花会同伴会合。小说提及杭州分舵，以城区示意。"
    },
    {
      id: "honghua-taoranting", name: "红花会", site: "北京 · 陶然亭一带", coord: [116.38, 39.88], kind: "activity",
      periods: { feihuwaizhuan: [[1769, 1769]] },
      evidence: "福康安的掌门人大会之后，红花会众人在陶然亭一带活动。"
    },
    {
      id: "wuhumen", name: "五虎门", site: "广东佛山 · 佛山镇一带", coord: [113.11, 23.03], kind: "activity",
      periods: { feihuwaizhuan: [[1769, 1769]] },
      evidence: "佛山血印石一案涉及五虎门掌门凤天南。"
    },
    activity("gaibang-xingzilin", "丐帮", "chronology-036", "杏子林之会，萧峰的身世在此公开。"),
    activity("gaibang-junshan", "丐帮", "junshan-assembly", "君山大会，黄蓉在会上揭穿杨康。"),
    activity("gaibang-xiangyang", "丐帮", "chronology-133", "襄阳集会，丐帮推举新首领。"),
    activity("gaibang-lulong", "丐帮", "chronology-162", "卢龙集会，假帮主露出破绽。"),
    activity("honghua-yonghe", "红花会", "chronology-287", "小说收束时，红花会在雍和宫一带行动。")
  ];
})();
