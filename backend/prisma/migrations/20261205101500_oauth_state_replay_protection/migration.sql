-- Additive one-time OAuth state tracking (shared across API instances).
-- Stores only a hash of the state id; PKCE secrets remain outside the database.

CREATE TABLE "oauth_states" (
    "id" UUID NOT NULL,
    "state_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "consumed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "oauth_states_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "oauth_states_state_hash_key" ON "oauth_states"("state_hash");

CREATE INDEX "oauth_states_expires_at_idx" ON "oauth_states"("expires_at");

CREATE INDEX "oauth_states_consumed_at_idx" ON "oauth_states"("consumed_at");
