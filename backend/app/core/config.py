from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Server-side configuration. Secrets never leave the backend."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=False)

    APP_NAME: str = "OpportunityOS"
    ENV: str = "development"
    API_PREFIX: str = "/api/v1"

    DATABASE_URL: str = "sqlite:///./opportunityos.db"
    SECRET_KEY: str = "dev-only-insecure-key-change-me"
    JWT_SECRET_KEY: str = "dev-only-insecure-jwt-key-change-me"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_MINUTES: int = 60
    REFRESH_TOKEN_DAYS: int = 14
    COOKIE_SECURE: bool = False
    COOKIE_DOMAIN: str | None = None
    FRONTEND_URL: str = "http://localhost:3000"

    LLM_PROVIDER: str = ""
    LLM_API_KEY: str = ""
    LLM_MODEL: str = ""
    LLM_BASE_URL: str = "https://api.openai.com/v1"

    OLOSTEP_API_KEY: str = ""
    CRUSTDATA_API_KEY: str = ""

    N8N_BASE_URL: str = ""
    N8N_API_KEY: str = ""
    N8N_WEBHOOK_URL: str = ""

    KEPLOY_CONFIGURATION: str = ""

    HTTP_TIMEOUT_SECONDS: float = 20.0
    MAX_AGENT_RETRIES: int = 2

    @property
    def llm_configured(self) -> bool:
        return bool(self.LLM_PROVIDER and self.LLM_API_KEY and self.LLM_MODEL)


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
