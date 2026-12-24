/**
 * 版本化数据库迁移注册表。
 * 新增迁移时追加新的 id（按字典序递增）与 SQL 文件，不要修改已发布迁移的 SQL。
 */
const T1_DOWN_SQL = `DROP TABLE IF EXISTS afdian_audit_log;
DROP TABLE IF EXISTS afdian_verification;
DROP TABLE IF EXISTS afdian_session;
DROP TABLE IF EXISTS afdian_account;
ALTER TABLE afdian_user DROP COLUMN IF EXISTS image;
ALTER TABLE afdian_user DROP COLUMN IF EXISTS banned;
ALTER TABLE afdian_user DROP COLUMN IF EXISTS ban_reason;
ALTER TABLE afdian_user DROP COLUMN IF EXISTS ban_expires;`

export const MIGRATIONS = [
    {
        id: '001-t1-better-auth',
        description: 'T1 better-auth 表结构/列与密码迁移',
        sqlFile: '2026-12-22-t1-better-auth.sql',
        downSql: T1_DOWN_SQL,
    },
]
