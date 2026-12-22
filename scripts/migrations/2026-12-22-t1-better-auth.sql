-- T1 / better-auth 迁移脚本（2026-12-22）
-- 幂等、可在事务内执行；生产执行前请先备份数据库并先运行 --dry-run 审核输出。
-- 表前缀沿用 TypeORM entityPrefix 默认值 afdian_。

ALTER TABLE afdian_user ALTER COLUMN id SET DEFAULT pg_catalog.gen_random_uuid();
ALTER TABLE afdian_user ADD COLUMN IF NOT EXISTS image varchar(255);
ALTER TABLE afdian_user ADD COLUMN IF NOT EXISTS banned boolean NOT NULL DEFAULT false;
ALTER TABLE afdian_user ADD COLUMN IF NOT EXISTS ban_reason varchar(255);
ALTER TABLE afdian_user ADD COLUMN IF NOT EXISTS ban_expires timestamp with time zone;

-- better-auth 将密码存入 afdian_account(provider_id='credential')，旧列保留但允许为空
ALTER TABLE afdian_user ALTER COLUMN password DROP NOT NULL;

-- better-auth user.name 映射到 nickname；补全历史空昵称
UPDATE afdian_user SET nickname = username WHERE nickname IS NULL OR btrim(nickname) = '';

-- 管理员邮箱由部署者通过 ADMIN_EMAIL 提供，迁移时视为已验证，避免开启邮箱验证强制后无法登录
UPDATE afdian_user SET email_verified = true WHERE role = 'ADMIN' AND COALESCE(email_verified, false) = false;

CREATE TABLE IF NOT EXISTS afdian_account (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES afdian_user(id) ON DELETE CASCADE,
    provider_id varchar(255) NOT NULL,
    account_id varchar(255) NOT NULL,
    password varchar(255),
    access_token varchar(255),
    refresh_token varchar(255),
    id_token text,
    access_token_expires_at timestamp with time zone,
    refresh_token_expires_at timestamp with time zone,
    scope varchar(255),
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT uq_afdian_account_provider_account UNIQUE (provider_id, account_id)
);
CREATE INDEX IF NOT EXISTS idx_afdian_account_user_id ON afdian_account (user_id);

CREATE TABLE IF NOT EXISTS afdian_session (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES afdian_user(id) ON DELETE CASCADE,
    token varchar(255) NOT NULL UNIQUE,
    expires_at timestamp with time zone NOT NULL,
    ip_address varchar(255),
    user_agent varchar(512),
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_afdian_session_user_id ON afdian_session (user_id);
CREATE INDEX IF NOT EXISTS idx_afdian_session_expires_at ON afdian_session (expires_at);

CREATE TABLE IF NOT EXISTS afdian_verification (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    identifier varchar(255) NOT NULL,
    value text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_afdian_verification_identifier ON afdian_verification (identifier);

CREATE TABLE IF NOT EXISTS afdian_audit_log (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    actor_id uuid,
    target_user_id uuid,
    action varchar(100) NOT NULL,
    metadata jsonb,
    ip_address varchar(100),
    user_agent varchar(512),
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_afdian_audit_log_actor_id ON afdian_audit_log (actor_id);
CREATE INDEX IF NOT EXISTS idx_afdian_audit_log_target_user_id ON afdian_audit_log (target_user_id);
CREATE INDEX IF NOT EXISTS idx_afdian_audit_log_action ON afdian_audit_log (action);

-- 将现有 bcrypt 密码迁移为 better-auth credential account（不修改原 user.password 列，保留回滚依据）
INSERT INTO afdian_account (id, user_id, provider_id, account_id, password, created_at, updated_at)
SELECT gen_random_uuid(), u.id, 'credential', u.id, u.password, now(), now()
FROM afdian_user u
WHERE u.password IS NOT NULL
  AND u.password <> ''
  -- 旧 OAuth/Auth0 用户的随机占位密码不迁移，保留其首次通过会话 setPassword 的路径
  AND NOT ((u.auth_0_id IS NOT NULL OR u.oauth_id IS NOT NULL) AND u.initial_password = true)
  AND NOT EXISTS (
      SELECT 1 FROM afdian_account a
      WHERE a.provider_id = 'credential' AND a.user_id = u.id
  )
ON CONFLICT (provider_id, account_id) DO NOTHING;
