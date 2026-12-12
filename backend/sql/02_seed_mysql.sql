-- =============================================================
-- 校园二手交易平台 · 演示数据
-- 由 backend/scripts/gen_sql.py 从本地 sqlite 库导出
-- 学生演示账号密码 123456，管理员 ADMIN001 密码 zxcv1234.（bcrypt 哈希，勿明文比对）
-- =============================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
USE `campus_market`;

-- acc_user（6 行）
DELETE FROM `acc_user`;
INSERT INTO `acc_user` (`id`, `student_no`, `real_name`, `nickname`, `email`, `password_hash`, `college`, `grade`, `trade_place`, `avatar_text`, `credit_score`, `role`, `status`, `bio`, `verified`, `last_login_at`, `created_at`, `updated_at`, `is_deleted`) VALUES (1, '20221101', '陈家豪', '陈小豪', 'chenjh@campus.edu.cn', '$2b$12$dz7dQMExght28Y7h2Wa2k.ekDjAB73Gq/peEsCmKoNCjQG2nXY7um', '人工智能学院', '2022 级', '图书馆前', '陈', 96, 'student', 'active', '毕业季清仓，宿舍东西都在出，可小刀。', 1, NULL, '2025-10-15 11:29:16', '2026-12-09 12:08:58', 0);
INSERT INTO `acc_user` (`id`, `student_no`, `real_name`, `nickname`, `email`, `password_hash`, `college`, `grade`, `trade_place`, `avatar_text`, `credit_score`, `role`, `status`, `bio`, `verified`, `last_login_at`, `created_at`, `updated_at`, `is_deleted`) VALUES (2, '20213102', '林小雨', '小雨点', 'linxy@campus.edu.cn', '$2b$12$dz7dQMExght28Y7h2Wa2k.ekDjAB73Gq/peEsCmKoNCjQG2nXY7um', '文法学院', '2021 级', '一食堂前', '林', 99, 'student', 'active', '出闲置书籍和护肤品，都是自用正品。', 1, NULL, '2025-04-08 11:29:16', '2026-12-09 12:08:58', 0);
INSERT INTO `acc_user` (`id`, `student_no`, `real_name`, `nickname`, `email`, `password_hash`, `college`, `grade`, `trade_place`, `avatar_text`, `credit_score`, `role`, `status`, `bio`, `verified`, `last_login_at`, `created_at`, `updated_at`, `is_deleted`) VALUES (3, '20231003', '王梓涵', '梓涵', 'wangzh@campus.edu.cn', '$2b$12$dz7dQMExght28Y7h2Wa2k.ekDjAB73Gq/peEsCmKoNCjQG2nXY7um', '智能建造学院', '2023 级', '2号楼前', '王', 92, 'student', 'active', '爱好骑行和摄影，闲置装备不定期更新。', 1, NULL, '2026-03-24 11:29:16', '2026-12-09 12:08:58', 0);
INSERT INTO `acc_user` (`id`, `student_no`, `real_name`, `nickname`, `email`, `password_hash`, `college`, `grade`, `trade_place`, `avatar_text`, `credit_score`, `role`, `status`, `bio`, `verified`, `last_login_at`, `created_at`, `updated_at`, `is_deleted`) VALUES (4, '20201109', '赵一鸣', '一鸣', 'zhaoym@campus.edu.cn', '$2b$12$dz7dQMExght28Y7h2Wa2k.ekDjAB73Gq/peEsCmKoNCjQG2nXY7um', '食品工程学院', '2020 级', '菜鸟驿站前', '赵', 78, 'student', 'limited', '即将毕业，很多东西低价出。', 1, NULL, '2024-06-22 11:29:16', '2026-12-09 12:08:58', 0);
INSERT INTO `acc_user` (`id`, `student_no`, `real_name`, `nickname`, `email`, `password_hash`, `college`, `grade`, `trade_place`, `avatar_text`, `credit_score`, `role`, `status`, `bio`, `verified`, `last_login_at`, `created_at`, `updated_at`, `is_deleted`) VALUES (5, '20220744', '刘思远', '思远', 'liusy@campus.edu.cn', '$2b$12$dz7dQMExght28Y7h2Wa2k.ekDjAB73Gq/peEsCmKoNCjQG2nXY7um', '教师教育学院', '2022 级', '图书馆前', '刘', 95, 'student', 'active', '考研上岸，资料全出。', 1, NULL, '2025-11-04 11:29:16', '2026-12-09 12:08:58', 0);
INSERT INTO `acc_user` (`id`, `student_no`, `real_name`, `nickname`, `email`, `password_hash`, `college`, `grade`, `trade_place`, `avatar_text`, `credit_score`, `role`, `status`, `bio`, `verified`, `last_login_at`, `created_at`, `updated_at`, `is_deleted`) VALUES (99, 'ADMIN001', '张老师', '平台管理员', 'admin@campus.edu.cn', '$2b$12$UCfeyV49jxdadp0actFfNeJ74eaU2xzne.4TMvbLM1aQibPw9Xu8i', '学生工作部', '—', '图书馆前', '管', 100, 'admin', 'active', '负责商品审核、举报处置与分类维护。', 1, NULL, '2023-08-27 11:29:16', '2026-12-09 12:08:58', 0);

-- acc_verify（6 行）
DELETE FROM `acc_verify`;
INSERT INTO `acc_verify` (`id`, `student_no`, `email`, `method`, `status`, `remark`, `verified_at`, `created_at`, `user_id`) VALUES (15, '20221101', 'chenjh@campus.edu.cn', 'student_no_email', 'passed', '演示数据：学号与校园邮箱域名匹配，自动通过', '2025-10-15 11:29:16', '2026-12-09 12:08:58', 1);
INSERT INTO `acc_verify` (`id`, `student_no`, `email`, `method`, `status`, `remark`, `verified_at`, `created_at`, `user_id`) VALUES (16, '20213102', 'linxy@campus.edu.cn', 'student_no_email', 'passed', '演示数据：学号与校园邮箱域名匹配，自动通过', '2025-04-08 11:29:16', '2026-12-09 12:08:58', 2);
INSERT INTO `acc_verify` (`id`, `student_no`, `email`, `method`, `status`, `remark`, `verified_at`, `created_at`, `user_id`) VALUES (17, '20231003', 'wangzh@campus.edu.cn', 'student_no_email', 'passed', '演示数据：学号与校园邮箱域名匹配，自动通过', '2026-03-24 11:29:16', '2026-12-09 12:08:58', 3);
INSERT INTO `acc_verify` (`id`, `student_no`, `email`, `method`, `status`, `remark`, `verified_at`, `created_at`, `user_id`) VALUES (18, '20201109', 'zhaoym@campus.edu.cn', 'student_no_email', 'passed', '演示数据：学号与校园邮箱域名匹配，自动通过', '2024-06-22 11:29:16', '2026-12-09 12:08:58', 4);
INSERT INTO `acc_verify` (`id`, `student_no`, `email`, `method`, `status`, `remark`, `verified_at`, `created_at`, `user_id`) VALUES (19, '20220744', 'liusy@campus.edu.cn', 'student_no_email', 'passed', '演示数据：学号与校园邮箱域名匹配，自动通过', '2025-11-04 11:29:16', '2026-12-09 12:08:58', 5);
INSERT INTO `acc_verify` (`id`, `student_no`, `email`, `method`, `status`, `remark`, `verified_at`, `created_at`, `user_id`) VALUES (20, 'ADMIN001', 'admin@campus.edu.cn', 'student_no_email', 'passed', '演示数据：学号与校园邮箱域名匹配，自动通过', '2023-08-27 11:29:16', '2026-12-09 12:08:58', 99);

-- goods_category（8 行）
DELETE FROM `goods_category`;
INSERT INTO `goods_category` (`id`, `name`, `emoji`, `sort`, `enabled`, `created_at`, `updated_at`) VALUES (1, '数码电子', '💻', 1, 1, '2026-12-09 12:08:58', '2026-12-09 12:08:58');
INSERT INTO `goods_category` (`id`, `name`, `emoji`, `sort`, `enabled`, `created_at`, `updated_at`) VALUES (2, '书籍教材', '📚', 2, 1, '2026-12-09 12:08:58', '2026-12-09 12:08:58');
INSERT INTO `goods_category` (`id`, `name`, `emoji`, `sort`, `enabled`, `created_at`, `updated_at`) VALUES (3, '生活用品', '🛏️', 3, 1, '2026-12-09 12:08:58', '2026-12-09 12:08:58');
INSERT INTO `goods_category` (`id`, `name`, `emoji`, `sort`, `enabled`, `created_at`, `updated_at`) VALUES (4, '运动户外', '🏀', 4, 1, '2026-12-09 12:08:58', '2026-12-09 12:08:58');
INSERT INTO `goods_category` (`id`, `name`, `emoji`, `sort`, `enabled`, `created_at`, `updated_at`) VALUES (5, '服饰鞋包', '👕', 5, 1, '2026-12-09 12:08:58', '2026-12-09 12:08:58');
INSERT INTO `goods_category` (`id`, `name`, `emoji`, `sort`, `enabled`, `created_at`, `updated_at`) VALUES (6, '美妆个护', '🧴', 6, 1, '2026-12-09 12:08:58', '2026-12-09 12:08:58');
INSERT INTO `goods_category` (`id`, `name`, `emoji`, `sort`, `enabled`, `created_at`, `updated_at`) VALUES (7, '乐器文娱', '🎸', 7, 1, '2026-12-09 12:08:58', '2026-12-09 12:08:58');
INSERT INTO `goods_category` (`id`, `name`, `emoji`, `sort`, `enabled`, `created_at`, `updated_at`) VALUES (8, '其他杂货', '📦', 8, 1, '2026-12-09 12:08:58', '2026-12-09 12:08:58');

-- goods_item（15 行）
DELETE FROM `goods_item`;
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (101, 'iPad Air 4 64G 深空灰 带笔和键盘', '大三买的，一直贴膜带壳使用，屏幕无划痕，电池健康 88%。\n含 Apple Pencil 二代（笔尖换过一次）和第三方妙控键盘，看网课记笔记很够用。\n毕业换新出，可当面验机，图书馆前或一食堂前都行。', '1680.00', '4399.00', '轻微使用痕迹', '图书馆前', 'on_sale', '', '/images/items/101.jpg', 428, 36, '2026-12-09 06:29:16', '2026-12-09 06:29:16', '2026-12-09 12:08:58', 0, 1, 2);
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (102, '考研数学全套资料 张宇 1000 题 + 真题', '2025 考研数学一，已上岸，全套转给学弟学妹。\n张宇基础 30 讲、1000 题、真题大全解，笔记做在便利贴上，可以撕掉。\n打包价，单买也可以聊。', '65.00', '210.00', '轻微使用痕迹', '一食堂前', 'on_sale', '', '/images/items/102.jpg', 206, 18, '2026-12-09 02:29:16', '2026-12-09 02:29:16', '2026-12-09 12:08:58', 0, 2, 5);
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (103, '捷安特 ATX 660 山地车 27 速 M 码', '大二买的，骑了两年，定期保养上油。\n刹车和变速都正常，车锁和打气筒一起送。\n只出本校，可约在 5 号楼前看车。', '680.00', '1980.00', '明显使用痕迹', '2号楼前', 'on_sale', '', '/images/items/103.jpg', 512, 44, '2026-12-08 09:29:16', '2026-12-08 09:29:16', '2026-12-09 12:08:58', 0, 4, 3);
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (104, '罗技 MX Master 3S 无线鼠标', '自用一年，功能全部正常，滚轮静音，附原装接收器和 Type-C 线。\n因为换了轨迹球出掉，成色很好。', '320.00', '699.00', '几乎全新', '图书馆前', 'on_sale', '', '/images/items/104.jpg', 158, 12, '2026-12-07 11:29:16', '2026-12-07 11:29:16', '2026-12-09 12:08:58', 0, 1, 1);
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (105, '宿舍小冰箱 45L 静音款', '毕业带不走，制冷正常，声音很小，放宿舍用刚好。\n自提，东区 6 号楼，需要自己搬一下。', '180.00', '499.00', '轻微使用痕迹', '1号楼前', 'reserved', '', '/images/items/105.jpg', 331, 27, '2026-12-06 11:29:16', '2026-12-06 11:29:16', '2026-12-09 12:08:58', 0, 3, 2);
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (106, 'Nike Air Force 1 白色 42 码', '买了穿了三次，尺码偏大不合脚。已清洗，鞋盒还在。\n支持当面看鞋，假一赔十。', '380.00', '799.00', '几乎全新', '菜鸟驿站前', 'on_sale', '', '/images/items/106.jpg', 274, 21, '2026-12-06 01:53:16', '2026-12-06 01:53:16', '2026-12-09 12:08:58', 0, 5, 3);
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (107, '雅马哈 F310 民谣吉他 41 寸', '大一开始学，后来忙就没弹了，一直放在琴包里。\n音准正常，琴颈无变形，送变调夹、背带和备用弦。', '420.00', '1080.00', '轻微使用痕迹', '5号楼前', 'on_sale', '', '/images/items/107.jpg', 189, 15, '2026-12-05 11:29:16', '2026-12-05 11:29:16', '2026-12-09 12:08:58', 0, 7, 5);
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (108, '台灯 + 床上书桌 打包出', '毕业清仓，护眼台灯三档调光，床上书桌可折叠。\n两件一起 60，单要台灯 40。', '60.00', '168.00', '明显使用痕迹', '北区 7 号宿舍楼下', 'on_sale', '', '/images/items/108.jpg', 96, 6, '2026-12-04 21:05:16', '2026-12-04 21:05:16', '2026-12-09 12:08:58', 0, 3, 4);
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (109, '兰蔻小黑瓶精华 30ml 剩九成', '专柜购买有小票，用了两三次，日期到 2027 年。\n皮肤不合适出掉，可当面看批号。', '260.00', '760.00', '几乎全新', '菜鸟驿站前', 'on_sale', '', '/images/items/109.jpg', 143, 11, '2026-12-04 06:41:16', '2026-12-04 06:41:16', '2026-12-09 12:08:58', 0, 6, 2);
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (110, '考研英语一 黄皮书真题 2010-2024', '做完了阅读部分，答案册完整，作文部分没写过。\n适合用来二刷和看解析。', '35.00', '128.00', '明显使用痕迹', '图书馆前', 'pending', '', '/images/items/110.jpg', 0, 0, '2026-12-09 10:49:16', '2026-12-09 10:49:16', '2026-12-09 12:08:58', 0, 2, 1);
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (111, '索尼 WH-1000XM4 头戴降噪耳机', '去年双十一买的，通勤和自习用。\n耳罩无脱皮，降噪正常，附收纳包和音频线。', '890.00', '2299.00', '轻微使用痕迹', '2号楼前', 'on_sale', '', '/images/items/111.jpg', 367, 31, '2026-12-03 11:29:16', '2026-12-03 11:29:16', '2026-12-09 12:08:58', 0, 1, 3);
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (112, '迪卡侬瑜伽垫 183×61cm 加厚', '买来练了不到十次，一直卷着放。已擦洗消毒。', '25.00', '79.00', '几乎全新', '5号楼前', 'sold', '', '/images/items/112.jpg', 88, 4, '2026-11-30 11:29:16', '2026-11-30 11:29:16', '2026-12-09 12:08:58', 0, 4, 5);
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (113, '全新未拆 保温杯 500ml', '活动发的奖品，用不上，便宜出。', '30.00', '89.00', '全新', '一食堂前', 'pending', '', '/images/items/113.jpg', 0, 0, '2026-12-09 09:29:16', '2026-12-09 09:29:16', '2026-12-09 12:08:58', 0, 8, 4);
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (114, '校外代购 各类商品均可 价格私聊', '非校内二手物品，代购跑腿类服务。\n有意向站内私信联系。', '200.00', '0.00', '全新', '3 号教学楼大厅', 'pending', '', '/images/items/114.jpg', 0, 0, '2026-12-09 08:29:16', '2026-12-09 08:29:16', '2026-12-09 12:08:58', 0, 8, 4);
INSERT INTO `goods_item` (`id`, `title`, `description`, `price`, `original_price`, `condition_level`, `trade_place`, `status`, `reject_reason`, `cover_url`, `views`, `favorite_count`, `published_at`, `created_at`, `updated_at`, `is_deleted`, `category_id`, `seller_id`) VALUES (115, '人体工学椅 网面透气 可躺', '去年买的，坐感很好，因为要毕业了出掉。自提。', '260.00', '899.00', '轻微使用痕迹', '1号楼前', 'rejected', '图片与描述不匹配，请补充实物照片后重新提交', '/images/items/115.jpg', 12, 0, '2026-12-06 11:29:16', '2026-12-06 11:29:16', '2026-12-09 12:08:58', 0, 3, 1);

-- goods_image（18 行）
DELETE FROM `goods_image`;
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (39, '/images/items/101.jpg', 0, '2026-12-09 12:08:58', 101);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (40, '/images/items/102.jpg', 0, '2026-12-09 12:08:58', 102);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (41, '/images/items/103.jpg', 0, '2026-12-09 12:08:58', 103);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (42, '/images/items/103b.jpg', 1, '2026-12-09 12:08:58', 103);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (43, '/images/items/104.jpg', 0, '2026-12-09 12:08:58', 104);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (44, '/images/items/105.jpg', 0, '2026-12-09 12:08:58', 105);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (45, '/images/items/106.jpg', 0, '2026-12-09 12:08:58', 106);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (46, '/images/items/106b.jpg', 1, '2026-12-09 12:08:58', 106);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (47, '/images/items/107.jpg', 0, '2026-12-09 12:08:58', 107);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (48, '/images/items/108.jpg', 0, '2026-12-09 12:08:58', 108);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (49, '/images/items/109.jpg', 0, '2026-12-09 12:08:58', 109);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (50, '/images/items/110.jpg', 0, '2026-12-09 12:08:58', 110);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (51, '/images/items/111.jpg', 0, '2026-12-09 12:08:58', 111);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (52, '/images/items/111b.jpg', 1, '2026-12-09 12:08:58', 111);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (53, '/images/items/112.jpg', 0, '2026-12-09 12:08:58', 112);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (54, '/images/items/113.jpg', 0, '2026-12-09 12:08:58', 113);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (55, '/images/items/114.jpg', 0, '2026-12-09 12:08:58', 114);
INSERT INTO `goods_image` (`id`, `url`, `sort`, `created_at`, `item_id`) VALUES (56, '/images/items/115.jpg', 0, '2026-12-09 12:08:58', 115);

-- goods_favorite（3 行）
DELETE FROM `goods_favorite`;
INSERT INTO `goods_favorite` (`id`, `created_at`, `item_id`, `user_id`) VALUES (9, '2026-12-09 07:29:16', 101, 1);
INSERT INTO `goods_favorite` (`id`, `created_at`, `item_id`, `user_id`) VALUES (10, '2026-12-08 15:29:16', 103, 1);
INSERT INTO `goods_favorite` (`id`, `created_at`, `item_id`, `user_id`) VALUES (11, '2026-12-07 11:29:16', 111, 1);

-- msg_conversation（2 行）
DELETE FROM `msg_conversation`;
INSERT INTO `msg_conversation` (`id`, `last_message`, `last_message_at`, `buyer_unread`, `seller_unread`, `created_at`, `updated_at`, `buyer_id`, `item_id`, `seller_id`) VALUES (1, '键盘是第三方的妙控款，手感还不错。明天下午三点图书馆前可以', '2026-12-09 11:17:16', 1, 0, '2026-12-09 09:59:16', '2026-12-09 12:08:58', 1, 101, 2);
INSERT INTO `msg_conversation` (`id`, `last_message`, `last_message_at`, `buyer_unread`, `seller_unread`, `created_at`, `updated_at`, `buyer_id`, `item_id`, `seller_id`) VALUES (2, '已经有人预订了，如果他不要我再联系你哈', '2026-12-09 03:29:16', 0, 0, '2026-12-09 02:29:16', '2026-12-09 12:08:58', 1, 105, 2);

-- msg_message（6 行）
DELETE FROM `msg_message`;
INSERT INTO `msg_message` (`id`, `content`, `is_read`, `created_at`, `conversation_id`, `sender_id`) VALUES (15, '同学你好，iPad 还在吗？电池健康多少呀', 1, '2026-12-09 09:59:16', 1, 1);
INSERT INTO `msg_message` (`id`, `content`, `is_read`, `created_at`, `conversation_id`, `sender_id`) VALUES (16, '在的，电池 88%，一直贴膜用，屏幕没有划痕', 1, '2026-12-09 10:11:16', 1, 2);
INSERT INTO `msg_message` (`id`, `content`, `is_read`, `created_at`, `conversation_id`, `sender_id`) VALUES (17, '键盘是原装的吗？可以约明天下午图书馆看机吗', 1, '2026-12-09 10:49:16', 1, 1);
INSERT INTO `msg_message` (`id`, `content`, `is_read`, `created_at`, `conversation_id`, `sender_id`) VALUES (18, '键盘是第三方的妙控款，手感还不错。明天下午三点图书馆前可以', 0, '2026-12-09 11:17:16', 1, 2);
INSERT INTO `msg_message` (`id`, `content`, `is_read`, `created_at`, `conversation_id`, `sender_id`) VALUES (19, '冰箱还在吗？能便宜点不', 1, '2026-12-09 02:29:16', 2, 1);
INSERT INTO `msg_message` (`id`, `content`, `is_read`, `created_at`, `conversation_id`, `sender_id`) VALUES (20, '已经有人预订了，如果他不要我再联系你哈', 1, '2026-12-09 03:29:16', 2, 2);

-- trade_order（3 行）
DELETE FROM `trade_order`;
INSERT INTO `trade_order` (`id`, `status`, `note`, `confirmed_at`, `completed_at`, `cancelled_at`, `cancel_reason`, `created_at`, `updated_at`, `buyer_id`, `item_id`, `seller_id`) VALUES (1, 'intent', '约周六上午 1 号楼前自提', NULL, NULL, NULL, '', '2026-12-09 01:29:16', '2026-12-09 12:08:58', 3, 105, 2);
INSERT INTO `trade_order` (`id`, `status`, `note`, `confirmed_at`, `completed_at`, `cancelled_at`, `cancel_reason`, `created_at`, `updated_at`, `buyer_id`, `item_id`, `seller_id`) VALUES (2, 'completed', '5 号楼前当面交易，已验货', '2026-12-04 11:29:16', '2026-12-07 11:29:16', NULL, '', '2026-12-04 11:29:16', '2026-12-09 12:08:58', 1, 112, 5);
INSERT INTO `trade_order` (`id`, `status`, `note`, `confirmed_at`, `completed_at`, `cancelled_at`, `cancel_reason`, `created_at`, `updated_at`, `buyer_id`, `item_id`, `seller_id`) VALUES (3, 'confirmed', '周三中午一食堂前', '2026-12-08 05:29:16', NULL, NULL, '', '2026-12-08 05:29:16', '2026-12-09 12:08:58', 3, 104, 1);

-- trade_review（2 行）
DELETE FROM `trade_review`;
INSERT INTO `trade_review` (`id`, `rating`, `content`, `tags`, `created_at`, `from_user_id`, `to_user_id`, `trade_id`) VALUES (1, 5, '东西和描述一致，人也很好，提前到了约定地点。', '描述相符,准时', '2026-12-07 11:29:16', 1, 5, 2);
INSERT INTO `trade_review` (`id`, `rating`, `content`, `tags`, `created_at`, `from_user_id`, `to_user_id`, `trade_id`) VALUES (2, 5, '爽快，付款及时。', '沟通顺畅', '2026-12-07 12:29:16', 5, 1, 2);

-- gov_report（3 行）
DELETE FROM `gov_report`;
INSERT INTO `gov_report` (`id`, `target_type`, `target_id`, `reason`, `detail`, `status`, `result`, `handled_at`, `created_at`, `updated_at`, `handler_id`, `reporter_id`) VALUES (1, 'item', 114, '违规内容', '该商品并非实物，属于平台不允许发布的服务类内容，请核实处理。', 'pending', '', NULL, '2026-12-09 08:59:16', '2026-12-09 12:08:58', NULL, 2);
INSERT INTO `gov_report` (`id`, `target_type`, `target_id`, `reason`, `detail`, `status`, `result`, `handled_at`, `created_at`, `updated_at`, `handler_id`, `reporter_id`) VALUES (2, 'user', 4, '虚假交易', '约好交易后一直不到场，消息也不回，怀疑是恶意占位。', 'processing', '', NULL, '2026-12-08 09:29:16', '2026-12-09 12:08:58', 99, 3);
INSERT INTO `gov_report` (`id`, `target_type`, `target_id`, `reason`, `detail`, `status`, `result`, `handled_at`, `created_at`, `updated_at`, `handler_id`, `reporter_id`) VALUES (3, 'item', 108, '描述不实', '台灯实际只有两档调光，和描述的三档不一致。', 'done', '已联系卖家修改描述，商品保持上架。', '2026-12-05 11:29:16', '2026-12-05 11:29:16', '2026-12-09 12:08:58', 99, 5);

-- gov_item_audit（3 行）
DELETE FROM `gov_item_audit`;
INSERT INTO `gov_item_audit` (`id`, `action`, `reason`, `from_status`, `to_status`, `created_at`, `auditor_id`, `item_id`) VALUES (6, 'reject', '第 2 张图看不清机身划痕，请补拍后再提交', 'pending', 'rejected', '2026-12-09 12:08:58', 99, 111);
INSERT INTO `gov_item_audit` (`id`, `action`, `reason`, `from_status`, `to_status`, `created_at`, `auditor_id`, `item_id`) VALUES (7, 'approve', '', 'pending', 'on_sale', '2026-12-09 12:08:58', 99, 111);
INSERT INTO `gov_item_audit` (`id`, `action`, `reason`, `from_status`, `to_status`, `created_at`, `auditor_id`, `item_id`) VALUES (8, 'reject', '描述中含微信号，请移除站外联系方式后重新提交', 'pending', 'rejected', '2026-12-09 12:08:58', 99, 115);

-- gov_credit_log（7 行）
DELETE FROM `gov_credit_log`;
INSERT INTO `gov_credit_log` (`id`, `change`, `before_score`, `after_score`, `reason`, `source`, `source_id`, `created_at`, `operator_id`, `user_id`) VALUES (16, -2, 98, 96, '商品描述与实际不符，举报核实成立', 'report', 3, '2026-12-09 12:08:58', 99, 1);
INSERT INTO `gov_credit_log` (`id`, `change`, `before_score`, `after_score`, `reason`, `source`, `source_id`, `created_at`, `operator_id`, `user_id`) VALUES (17, -2, 98, 96, '约定时间未到场，买家反馈', 'trade', 2, '2026-12-09 12:08:58', NULL, 1);
INSERT INTO `gov_credit_log` (`id`, `change`, `before_score`, `after_score`, `reason`, `source`, `source_id`, `created_at`, `operator_id`, `user_id`) VALUES (18, -1, 100, 99, '首次违规，警告处理', 'manual', NULL, '2026-12-09 12:08:58', 99, 2);
INSERT INTO `gov_credit_log` (`id`, `change`, `before_score`, `after_score`, `reason`, `source`, `source_id`, `created_at`, `operator_id`, `user_id`) VALUES (19, -8, 100, 92, '多次发布信息不完整的商品', 'report', 3, '2026-12-09 12:08:58', 99, 3);
INSERT INTO `gov_credit_log` (`id`, `change`, `before_score`, `after_score`, `reason`, `source`, `source_id`, `created_at`, `operator_id`, `user_id`) VALUES (20, -10, 88, 78, '发布违规商品，审核驳回', 'report', 1, '2026-12-09 12:08:58', 99, 4);
INSERT INTO `gov_credit_log` (`id`, `change`, `before_score`, `after_score`, `reason`, `source`, `source_id`, `created_at`, `operator_id`, `user_id`) VALUES (21, -12, 90, 78, '多次爽约，恶意占用交易名额', 'report', 2, '2026-12-09 12:08:58', 99, 4);
INSERT INTO `gov_credit_log` (`id`, `change`, `before_score`, `after_score`, `reason`, `source`, `source_id`, `created_at`, `operator_id`, `user_id`) VALUES (22, -5, 100, 95, '交易纠纷，协商后部分退款', 'trade', 2, '2026-12-09 12:08:58', NULL, 5);

-- sys_admin_log（4 行）
DELETE FROM `sys_admin_log`;
INSERT INTO `sys_admin_log` (`id`, `module`, `action`, `target_type`, `target_id`, `detail`, `ip`, `created_at`, `admin_id`) VALUES (9, 'review', 'approve_item', 'item', 111, '审核通过，商品进入在售', '', '2026-12-09 12:08:58', 99);
INSERT INTO `sys_admin_log` (`id`, `module`, `action`, `target_type`, `target_id`, `detail`, `ip`, `created_at`, `admin_id`) VALUES (10, 'review', 'reject_item', 'item', 115, '驳回：描述含站外联系方式', '', '2026-12-09 12:08:58', 99);
INSERT INTO `sys_admin_log` (`id`, `module`, `action`, `target_type`, `target_id`, `detail`, `ip`, `created_at`, `admin_id`) VALUES (11, 'report', 'handle_report', 'report', 3, '已联系卖家修改描述，商品保持上架', '', '2026-12-09 12:08:58', 99);
INSERT INTO `sys_admin_log` (`id`, `module`, `action`, `target_type`, `target_id`, `detail`, `ip`, `created_at`, `admin_id`) VALUES (12, 'category', 'update_category', 'category', 8, '调整「其他杂货」排序至末位', '', '2026-12-09 12:08:58', 99);

SET FOREIGN_KEY_CHECKS = 1;
