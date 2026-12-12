-- =============================================================
-- 校园二手交易平台 · MySQL 建库脚本
-- 由 backend/scripts/gen_sql.py 依据 Tortoise ORM 模型自动生成
-- 适用：MySQL 8.0 / Navicat 直接运行
-- 执行顺序：先 01_schema_mysql.sql，再 02_seed_mysql.sql
-- =============================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `campus_market` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE `campus_market`;

CREATE TABLE IF NOT EXISTS `acc_user` (
    `id` BIGINT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `student_no` VARCHAR(20) NOT NULL UNIQUE COMMENT '学号／管理员账号',
    `real_name` VARCHAR(32) NOT NULL COMMENT '真实姓名，仅管理员可见',
    `nickname` VARCHAR(32) NOT NULL COMMENT '对外展示昵称',
    `email` VARCHAR(120) NOT NULL UNIQUE COMMENT '校园邮箱',
    `password_hash` VARCHAR(128) NOT NULL COMMENT 'bcrypt 哈希，不存明文',
    `college` VARCHAR(64) NOT NULL COMMENT '所属学院／部门（注册时从 9 个二级学院中选择）',
    `grade` VARCHAR(16) NOT NULL COMMENT '年级',
    `trade_place` VARCHAR(64) NOT NULL COMMENT '常驻交易地点，发布商品时默认带出',
    `avatar_text` VARCHAR(4) NOT NULL COMMENT '头像占位文字',
    `credit_score` SMALLINT NOT NULL COMMENT '信用分，0-100',
    `role` VARCHAR(16) NOT NULL COMMENT 'STUDENT: student / ADMIN: admin',
    `status` VARCHAR(16) NOT NULL COMMENT 'ACTIVE: active / LIMITED: limited / BANNED: banned',
    `bio` VARCHAR(255) NOT NULL COMMENT '个人简介',
    `verified` BOOL NOT NULL COMMENT '校内身份是否已核验',
    `last_login_at` DATETIME(6),
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NOT NULL,
    `is_deleted` BOOL NOT NULL,
    KEY `idx_acc_user_role_783a71` (`role`, `status`),
    KEY `idx_acc_user_is_dele_d9bb47` (`is_deleted`)
) CHARACTER SET utf8mb4 COMMENT='账号主体。学生与管理员共用，避免两套登录体系带来的鉴权分叉。';

CREATE TABLE IF NOT EXISTS `acc_verify` (
    `id` BIGINT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `student_no` VARCHAR(20) NOT NULL COMMENT '提交的学号',
    `email` VARCHAR(120) NOT NULL COMMENT '提交的校园邮箱',
    `method` VARCHAR(24) NOT NULL COMMENT 'STUDENT_NO_EMAIL: student_no_email / ADMIN_ASSIGN: admin_assign',
    `status` VARCHAR(16) NOT NULL COMMENT 'PASSED: passed / FAILED: failed',
    `remark` VARCHAR(255) NOT NULL COMMENT '核验说明／失败原因',
    `verified_at` DATETIME(6),
    `created_at` DATETIME(6) NOT NULL,
    `user_id` BIGINT NOT NULL COMMENT '被核验账号',
    CONSTRAINT `fk_acc_veri_acc_user_31b6eb88` FOREIGN KEY (`user_id`) REFERENCES `acc_user` (`id`) ON DELETE CASCADE,
    KEY `idx_acc_verify_user_id_f58592` (`user_id`, `created_at`),
    KEY `idx_acc_verify_status_76f8bb` (`status`)
) CHARACTER SET utf8mb4 COMMENT='校内身份核验流水。每次注册核验或管理员改绑都留一条。';

CREATE TABLE IF NOT EXISTS `goods_category` (
    `id` BIGINT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `name` VARCHAR(32) NOT NULL UNIQUE COMMENT '分类名称',
    `emoji` VARCHAR(8) NOT NULL COMMENT '分类图标',
    `sort` INT NOT NULL COMMENT '展示排序，越小越靠前',
    `enabled` BOOL NOT NULL COMMENT '是否启用',
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NOT NULL,
    KEY `idx_goods_categ_enabled_7ed8f7` (`enabled`, `sort`)
) CHARACTER SET utf8mb4 COMMENT='商品分类字典。停用后不再出现在前台筛选，但历史商品保留原分类。';

CREATE TABLE IF NOT EXISTS `goods_item` (
    `id` BIGINT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `title` VARCHAR(120) NOT NULL COMMENT '商品标题',
    `description` LONGTEXT NOT NULL COMMENT '详细描述',
    `price` DECIMAL(10,2) NOT NULL COMMENT '售价',
    `original_price` DECIMAL(10,2) COMMENT '原价，用于展示折扣',
    `condition_level` VARCHAR(16) NOT NULL COMMENT '成色',
    `trade_place` VARCHAR(64) NOT NULL COMMENT '交易地点：7 个校内预设地点之一，或自定义文本',
    `status` VARCHAR(16) NOT NULL COMMENT '商品状态',
    `reject_reason` VARCHAR(255) NOT NULL COMMENT '驳回原因',
    `cover_url` VARCHAR(255) NOT NULL COMMENT '首图地址（冗余，避免列表页 N+1）',
    `views` INT NOT NULL COMMENT '浏览量',
    `favorite_count` INT NOT NULL COMMENT '收藏数（冗余计数）',
    `published_at` DATETIME(6) COMMENT '上架时间，检索默认按其降序',
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NOT NULL,
    `is_deleted` BOOL NOT NULL COMMENT '软删除，保留业务记录',
    `category_id` BIGINT NOT NULL COMMENT '分类',
    `seller_id` BIGINT NOT NULL COMMENT '卖家',
    CONSTRAINT `fk_goods_it_goods_ca_2830ec23` FOREIGN KEY (`category_id`) REFERENCES `goods_category` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_goods_it_acc_user_42de8dbc` FOREIGN KEY (`seller_id`) REFERENCES `acc_user` (`id`) ON DELETE RESTRICT,
    KEY `idx_goods_item_status_d838c6` (`status`, `published_at`),
    KEY `idx_goods_item_categor_502590` (`category_id`, `status`),
    KEY `idx_goods_item_seller__7d09cf` (`seller_id`, `status`),
    KEY `idx_goods_item_is_dele_ffa31b` (`is_deleted`, `status`)
) CHARACTER SET utf8mb4 COMMENT='商品主体。状态机见 docs：draft→pending→on_sale→reserved→sold，可转 off_shelf / rejected。';

CREATE TABLE IF NOT EXISTS `gov_credit_log` (
    `id` BIGINT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `change` SMALLINT NOT NULL COMMENT '变动值，正加负减',
    `before_score` SMALLINT NOT NULL,
    `after_score` SMALLINT NOT NULL,
    `reason` VARCHAR(128) NOT NULL COMMENT '变动原因',
    `source` VARCHAR(16) NOT NULL COMMENT 'REPORT: report / REVIEW: review / TRADE: trade / MANUAL: manual',
    `source_id` BIGINT COMMENT '来源单据 ID',
    `created_at` DATETIME(6) NOT NULL,
    `operator_id` BIGINT,
    `user_id` BIGINT NOT NULL,
    CONSTRAINT `fk_gov_cred_acc_user_e9261f61` FOREIGN KEY (`operator_id`) REFERENCES `acc_user` (`id`) ON DELETE SET NULL,
    CONSTRAINT `fk_gov_cred_acc_user_5b18879d` FOREIGN KEY (`user_id`) REFERENCES `acc_user` (`id`) ON DELETE CASCADE,
    KEY `idx_gov_credit__user_id_64ae97` (`user_id`, `created_at`),
    KEY `idx_gov_credit__source_50301f` (`source`, `source_id`)
) CHARACTER SET utf8mb4 COMMENT='信用分变动流水。after_score 与 acc_user.credit_score 保持同步。';

CREATE TABLE IF NOT EXISTS `gov_item_audit` (
    `id` BIGINT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `action` VARCHAR(16) NOT NULL COMMENT 'APPROVE: approve / REJECT: reject',
    `reason` VARCHAR(255) NOT NULL COMMENT '驳回原因',
    `from_status` VARCHAR(16) NOT NULL COMMENT '审核前状态',
    `to_status` VARCHAR(16) NOT NULL COMMENT '审核后状态',
    `created_at` DATETIME(6) NOT NULL,
    `auditor_id` BIGINT NOT NULL COMMENT '审核管理员',
    `item_id` BIGINT NOT NULL,
    CONSTRAINT `fk_gov_item_acc_user_6e8dc65a` FOREIGN KEY (`auditor_id`) REFERENCES `acc_user` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_gov_item_goods_it_7124c724` FOREIGN KEY (`item_id`) REFERENCES `goods_item` (`id`) ON DELETE CASCADE,
    KEY `idx_gov_item_au_item_id_90adf0` (`item_id`, `created_at`),
    KEY `idx_gov_item_au_auditor_59c13e` (`auditor_id`, `created_at`)
) CHARACTER SET utf8mb4 COMMENT='商品审核留痕。每次通过／驳回都追加一条，不覆盖历史。';

CREATE TABLE IF NOT EXISTS `gov_report` (
    `id` BIGINT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `target_type` VARCHAR(16) NOT NULL COMMENT '举报对象类型',
    `target_id` BIGINT NOT NULL COMMENT '对象 ID：商品 ID 或用户 ID',
    `reason` VARCHAR(32) NOT NULL COMMENT '举报理由',
    `detail` VARCHAR(500) NOT NULL COMMENT '补充说明与佐证',
    `status` VARCHAR(16) NOT NULL COMMENT 'PENDING: pending / PROCESSING: processing / DONE: done / REJECTED: rejected',
    `result` VARCHAR(500) NOT NULL COMMENT '处置结论，反馈给举报人',
    `handled_at` DATETIME(6),
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NOT NULL,
    `handler_id` BIGINT COMMENT '受理管理员',
    `reporter_id` BIGINT NOT NULL COMMENT '举报人',
    CONSTRAINT `fk_gov_repo_acc_user_62787280` FOREIGN KEY (`handler_id`) REFERENCES `acc_user` (`id`) ON DELETE SET NULL,
    CONSTRAINT `fk_gov_repo_acc_user_25845ecc` FOREIGN KEY (`reporter_id`) REFERENCES `acc_user` (`id`) ON DELETE CASCADE,
    KEY `idx_gov_report_status_9ea968` (`status`, `created_at`),
    KEY `idx_gov_report_target__bb9634` (`target_type`, `target_id`),
    KEY `idx_gov_report_reporte_da04ee` (`reporter_id`, `target_type`, `target_id`)
) CHARACTER SET utf8mb4 COMMENT='举报工单。重复举报在应用层拦截：同用户 + 同对象 + 进行中工单只允许一条。';

CREATE TABLE IF NOT EXISTS `msg_conversation` (
    `id` BIGINT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `last_message` VARCHAR(255) NOT NULL COMMENT '最后一条消息摘要',
    `last_message_at` DATETIME(6) COMMENT '最后消息时间',
    `buyer_unread` INT NOT NULL COMMENT '买家未读数',
    `seller_unread` INT NOT NULL COMMENT '卖家未读数',
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NOT NULL,
    `buyer_id` BIGINT NOT NULL,
    `item_id` BIGINT NOT NULL,
    `seller_id` BIGINT NOT NULL,
    UNIQUE KEY `uid_msg_convers_item_id_52abfb` (`item_id`, `buyer_id`, `seller_id`),
    CONSTRAINT `fk_msg_conv_acc_user_a0383602` FOREIGN KEY (`buyer_id`) REFERENCES `acc_user` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_msg_conv_goods_it_e2e6b4a0` FOREIGN KEY (`item_id`) REFERENCES `goods_item` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_msg_conv_acc_user_2257312f` FOREIGN KEY (`seller_id`) REFERENCES `acc_user` (`id`) ON DELETE CASCADE,
    KEY `idx_msg_convers_buyer_i_71c68c` (`buyer_id`, `last_message_at`),
    KEY `idx_msg_convers_seller__85ef25` (`seller_id`, `last_message_at`)
) CHARACTER SET utf8mb4 COMMENT='会话。同一买家对同一商品只会有一条，重复发起则复用。';

CREATE TABLE IF NOT EXISTS `msg_message` (
    `id` BIGINT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `content` VARCHAR(1000) NOT NULL COMMENT '消息内容',
    `is_read` BOOL NOT NULL COMMENT '对方是否已读',
    `created_at` DATETIME(6) NOT NULL,
    `conversation_id` BIGINT NOT NULL,
    `sender_id` BIGINT NOT NULL,
    CONSTRAINT `fk_msg_mess_msg_conv_3fe0f8ab` FOREIGN KEY (`conversation_id`) REFERENCES `msg_conversation` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_msg_mess_acc_user_8406eacc` FOREIGN KEY (`sender_id`) REFERENCES `acc_user` (`id`) ON DELETE CASCADE,
    KEY `idx_msg_message_convers_c6230c` (`conversation_id`, `created_at`)
) CHARACTER SET utf8mb4 COMMENT='消息明细。不可撤回，满足留痕要求。';

CREATE TABLE IF NOT EXISTS `sys_admin_log` (
    `id` BIGINT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `module` VARCHAR(16) NOT NULL COMMENT '所属模块',
    `action` VARCHAR(32) NOT NULL COMMENT '动作，如 approve_item / handle_report',
    `target_type` VARCHAR(16) NOT NULL COMMENT '对象类型',
    `target_id` BIGINT COMMENT '对象 ID',
    `detail` VARCHAR(500) NOT NULL COMMENT '操作说明',
    `ip` VARCHAR(45) NOT NULL COMMENT '来源 IP',
    `created_at` DATETIME(6) NOT NULL,
    `admin_id` BIGINT NOT NULL,
    CONSTRAINT `fk_sys_admi_acc_user_001f834f` FOREIGN KEY (`admin_id`) REFERENCES `acc_user` (`id`) ON DELETE RESTRICT,
    KEY `idx_sys_admin_l_admin_i_037c16` (`admin_id`, `created_at`),
    KEY `idx_sys_admin_l_module_b82b2b` (`module`, `created_at`)
) CHARACTER SET utf8mb4 COMMENT='管理端操作日志。只追加，不修改、不删除。';

CREATE TABLE IF NOT EXISTS `trade_order` (
    `id` BIGINT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `status` VARCHAR(16) NOT NULL COMMENT 'INTENT: intent / CONFIRMED: confirmed / COMPLETED: completed / CANCELLED: cancelled / EXPIRED: expired',
    `note` VARCHAR(255) NOT NULL COMMENT '交易备注／约定时间地点',
    `confirmed_at` DATETIME(6) COMMENT '双方确认成交时间',
    `completed_at` DATETIME(6) COMMENT '交割完成时间',
    `cancelled_at` DATETIME(6),
    `cancel_reason` VARCHAR(255) NOT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `updated_at` DATETIME(6) NOT NULL,
    `buyer_id` BIGINT NOT NULL,
    `item_id` BIGINT NOT NULL,
    `seller_id` BIGINT NOT NULL,
    CONSTRAINT `fk_trade_or_acc_user_972be8fd` FOREIGN KEY (`buyer_id`) REFERENCES `acc_user` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_trade_or_goods_it_3321d129` FOREIGN KEY (`item_id`) REFERENCES `goods_item` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_trade_or_acc_user_ad636d0c` FOREIGN KEY (`seller_id`) REFERENCES `acc_user` (`id`) ON DELETE RESTRICT,
    KEY `idx_trade_order_buyer_i_b922a8` (`buyer_id`, `status`),
    KEY `idx_trade_order_seller__b76c63` (`seller_id`, `status`),
    KEY `idx_trade_order_item_id_178dbb` (`item_id`, `status`),
    KEY `idx_trade_order_status_3c5b08` (`status`, `created_at`)
) CHARACTER SET utf8mb4 COMMENT='交易记录。状态：intent → confirmed → completed，可 cancelled / expired。';

CREATE TABLE IF NOT EXISTS `trade_review` (
    `id` BIGINT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `rating` SMALLINT NOT NULL COMMENT '评分 1-5',
    `content` VARCHAR(500) NOT NULL COMMENT '评价内容',
    `tags` VARCHAR(255) NOT NULL COMMENT '标签，逗号分隔',
    `created_at` DATETIME(6) NOT NULL,
    `from_user_id` BIGINT NOT NULL,
    `to_user_id` BIGINT NOT NULL,
    `trade_id` BIGINT NOT NULL,
    UNIQUE KEY `uid_trade_revie_trade_i_2f23f3` (`trade_id`, `from_user_id`),
    CONSTRAINT `fk_trade_re_acc_user_5768833f` FOREIGN KEY (`from_user_id`) REFERENCES `acc_user` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_trade_re_acc_user_c7c2f998` FOREIGN KEY (`to_user_id`) REFERENCES `acc_user` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_trade_re_trade_or_bbf234ff` FOREIGN KEY (`trade_id`) REFERENCES `trade_order` (`id`) ON DELETE CASCADE,
    KEY `idx_trade_revie_to_user_f4a3cc` (`to_user_id`, `created_at`)
) CHARACTER SET utf8mb4 COMMENT='互评。联合唯一索引 (trade_id, from_user_id) 保证每笔交易每人只评一次。';

CREATE TABLE IF NOT EXISTS `goods_favorite` (
    `id` BIGINT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `created_at` DATETIME(6) NOT NULL,
    `item_id` BIGINT NOT NULL,
    `user_id` BIGINT NOT NULL,
    UNIQUE KEY `uid_goods_favor_user_id_e6a3e6` (`user_id`, `item_id`),
    CONSTRAINT `fk_goods_fa_goods_it_00b8fb2c` FOREIGN KEY (`item_id`) REFERENCES `goods_item` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_goods_fa_acc_user_2d3c28d4` FOREIGN KEY (`user_id`) REFERENCES `acc_user` (`id`) ON DELETE CASCADE,
    KEY `idx_goods_favor_user_id_d4e6d6` (`user_id`, `created_at`)
) CHARACTER SET utf8mb4 COMMENT='收藏关系。联合唯一索引保证同一用户对同一商品只收藏一次。';

CREATE TABLE IF NOT EXISTS `goods_image` (
    `id` BIGINT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `url` VARCHAR(255) NOT NULL COMMENT '图片地址',
    `sort` INT NOT NULL COMMENT '排序',
    `created_at` DATETIME(6) NOT NULL,
    `item_id` BIGINT NOT NULL COMMENT '所属商品',
    CONSTRAINT `fk_goods_im_goods_it_7dc54088` FOREIGN KEY (`item_id`) REFERENCES `goods_item` (`id`) ON DELETE CASCADE,
    KEY `idx_goods_image_item_id_8241d4` (`item_id`, `sort`)
) CHARACTER SET utf8mb4 COMMENT='商品配图。sort 保证前台画廊顺序稳定。';

SET FOREIGN_KEY_CHECKS = 1;
