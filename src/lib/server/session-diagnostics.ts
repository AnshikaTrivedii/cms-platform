// Only fixed, reviewed messages may reach logs or the response. Do not log
// arbitrary exception messages: SDK/transport errors can contain credentials.
const configurationErrors: Record<string, { code: string; reason: string }> = {
  "A session secret is required": {
    code: "SESSION_SECRET_MISSING",
    reason: "Set SESSION_PASSWORD in the hosting environment's Functions scope.",
  },
  "Session password is too short": {
    code: "SESSION_PASSWORD_INVALID",
    reason: "SESSION_PASSWORD must contain at least 32 characters.",
  },
  "STAFF_APP_ORIGIN must be configured": {
    code: "STAFF_APP_ORIGIN_INVALID",
    reason: "Set STAFF_APP_ORIGIN to this staff app's HTTPS origin.",
  },
  "ORION_API_URL is required": {
    code: "ORION_API_URL_MISSING",
    reason: "Set ORION_API_URL in the hosting environment's Functions scope.",
  },
  "ORION_API_URL must be an HTTP(S) origin": {
    code: "ORION_API_URL_INVALID",
    reason: "ORION_API_URL must be the API origin without /api, credentials, or a query.",
  },
  "Production API requires HTTPS": {
    code: "ORION_API_URL_HTTPS_REQUIRED",
    reason: "Hosted deployments require an HTTPS ORION_API_URL, including dev sites.",
  },
  "Invalid session secret": {
    code: "SESSION_SECRET_INVALID",
    reason: "The configured session secret must contain at least 32 characters.",
  },
};

export function sessionFailure(error: unknown) {
  if (error instanceof Error) {
    // Own-property lookup also prevents exception messages such as 'constructor'
    // from accessing inherited values on this map.
    if (Object.hasOwn(configurationErrors, error.message)) {
      return configurationErrors[error.message];
    }
    if (error instanceof TypeError && error.message === "Invalid URL") {
      return {
        code: "SERVER_URL_INVALID",
        reason: "Check the URL format of STAFF_APP_ORIGIN and ORION_API_URL.",
      };
    }
    if (error.name === "CredentialsProviderError") {
      return {
        code: "SESSION_SECRET_ACCESS_FAILED",
        reason: "Session secret storage is unavailable. On Netlify, configure SESSION_PASSWORD instead of an AWS secret reference.",
      };
    }
  }
  return {
    code: "SESSION_UNAVAILABLE",
    reason: "Session initialization failed. Check server configuration and API availability.",
  };
}
