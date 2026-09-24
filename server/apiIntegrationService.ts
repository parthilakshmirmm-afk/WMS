import { WeighmentTransaction, ApiIntegrationSettings, ApiIntegrationLog, DEFAULT_API_INTEGRATION_SETTINGS } from '../src/types';
import { DB } from './db';

// In-memory cache for dynamic access tokens so we don't request a new token on every single transaction
interface CachedToken {
  token: string;
  headerName: string;
  headerValue: string;
  cachedAt: number;
  expiresInMs: number;
}
let memoryTokenCache: Record<string, CachedToken> = {};

/**
 * Safely extracts a value from a nested object using dot notation, e.g. "data.token" or "auth.access_token"
 */
export function extractNestedValue(obj: any, path?: string): any {
  if (!obj || !path) return obj;
  const parts = path.split('.');
  let current = obj;
  for (const part of parts) {
    if (current === undefined || current === null) return undefined;
    current = current[part];
  }
  return current;
}

/**
 * Resolves API credentials / headers based on the selected credential type.
 * Supports:
 *  1. 'none' - No auth headers
 *  2. 'api_key' - Custom header or query param
 *  3. 'bearer_token' - Static Bearer token in Authorization header
 *  4. 'basic_auth' - Direct Basic Auth (Base64) header
 *  5. 'token_basic_auth' - Generates token via Basic Auth on a token endpoint, then uses it for push
 *  6. 'token_post_body' - Generates token via POST body (email/username + password) on a login endpoint, then uses it for push
 */
export async function resolveApiAuthHeaders(
  settings: ApiIntegrationSettings,
  forceRefreshToken = false
): Promise<{
  success: boolean;
  headers: Record<string, string>;
  queryParams: Record<string, string>;
  tokenDetails?: any;
  error?: string;
}> {
  const headers: Record<string, string> = {};
  const queryParams: Record<string, string> = {};

  try {
    switch (settings.credentialType) {
      case 'none':
        return { success: true, headers, queryParams };

      case 'api_key': {
        const headerName = settings.apiKeyHeaderName?.trim() || 'X-API-Key';
        const apiKey = settings.apiKeyValue?.trim() || '';
        if (settings.apiKeyLocation === 'query') {
          queryParams[headerName] = apiKey;
        } else {
          headers[headerName] = apiKey;
        }
        return { success: true, headers, queryParams };
      }

      case 'bearer_token': {
        const token = settings.bearerToken?.trim() || '';
        headers['Authorization'] = `Bearer ${token}`;
        return { success: true, headers, queryParams };
      }

      case 'basic_auth': {
        const user = settings.basicAuthUsername || '';
        const pass = settings.basicAuthPassword || '';
        const base64 = Buffer.from(`${user}:${pass}`).toString('base64');
        headers['Authorization'] = `Basic ${base64}`;
        return { success: true, headers, queryParams };
      }

      case 'token_basic_auth': {
        const tokenUrl = settings.tokenBasicAuthUrl?.trim();
        if (!tokenUrl) {
          return { success: false, headers, queryParams, error: 'Token generation endpoint URL is empty.' };
        }

        const cacheKey = `basic_${tokenUrl}_${settings.tokenBasicUsername || ''}`;
        const cached = memoryTokenCache[cacheKey];
        if (!forceRefreshToken && cached && (Date.now() - cached.cachedAt < cached.expiresInMs)) {
          headers[cached.headerName] = cached.headerValue;
          return { success: true, headers, queryParams, tokenDetails: { cached: true, token: cached.token } };
        }

        // Generate token using Basic Authentication header
        const user = settings.tokenBasicUsername || '';
        const pass = settings.tokenBasicPassword || '';
        const authHeader = `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`;

        const reqHeaders: Record<string, string> = {
          'Authorization': authHeader,
          'Accept': 'application/json'
        };

        let reqBody: any = undefined;
        if (settings.tokenBasicBodyParams?.trim()) {
          const bodyStr = settings.tokenBasicBodyParams.trim();
          if (bodyStr.startsWith('{')) {
            reqHeaders['Content-Type'] = 'application/json';
            reqBody = bodyStr;
          } else {
            reqHeaders['Content-Type'] = 'application/x-www-form-urlencoded';
            reqBody = bodyStr;
          }
        }

        const method = settings.tokenBasicMethod || 'POST';
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), (settings.timeoutSeconds || 10) * 1000);

        const response = await fetch(tokenUrl, {
          method,
          headers: reqHeaders,
          body: method !== 'GET' ? reqBody : undefined,
          signal: controller.signal
        });
        clearTimeout(timeout);

        if (!response.ok) {
          const errText = await response.text();
          return {
            success: false,
            headers,
            queryParams,
            error: `Token endpoint returned HTTP ${response.status}: ${errText.slice(0, 300)}`
          };
        }

        const respJson = await response.json();
        const extractPath = settings.tokenBasicExtractPath?.trim() || 'access_token';
        const token = extractNestedValue(respJson, extractPath) || respJson.token || respJson.access_token || respJson.jwt;

        if (!token) {
          return {
            success: false,
            headers,
            queryParams,
            error: `Could not extract token from response at path "${extractPath}". Response: ${JSON.stringify(respJson).slice(0, 300)}`
          };
        }

        const headerName = settings.tokenBasicHeaderName?.trim() || 'Authorization';
        const prefix = settings.tokenBasicHeaderPrefix ? `${settings.tokenBasicHeaderPrefix.trim()} ` : '';
        const headerValue = `${prefix}${token}`.trim();

        // Cache for 30 minutes or parsed expires_in
        const expiresInSec = Number(respJson.expires_in) || 1800;
        memoryTokenCache[cacheKey] = {
          token,
          headerName,
          headerValue,
          cachedAt: Date.now(),
          expiresInMs: (expiresInSec - 60) * 1000
        };

        headers[headerName] = headerValue;
        return { success: true, headers, queryParams, tokenDetails: { token, expiresInSec, rawResponse: respJson } };
      }

      case 'token_post_body': {
        const tokenUrl = settings.tokenPostBodyUrl?.trim();
        if (!tokenUrl) {
          return { success: false, headers, queryParams, error: 'Token POST endpoint URL is empty.' };
        }

        const usernameField = settings.tokenPostUsernameField?.trim() || 'email';
        const passwordField = settings.tokenPostPasswordField?.trim() || 'password';
        const usernameVal = settings.tokenPostUsernameValue || '';
        const passwordVal = settings.tokenPostPasswordValue || '';

        const cacheKey = `body_${tokenUrl}_${usernameVal}`;
        const cached = memoryTokenCache[cacheKey];
        if (!forceRefreshToken && cached && (Date.now() - cached.cachedAt < cached.expiresInMs)) {
          headers[cached.headerName] = cached.headerValue;
          return { success: true, headers, queryParams, tokenDetails: { cached: true, token: cached.token } };
        }

        let bodyObj: Record<string, any> = {
          [usernameField]: usernameVal,
          [passwordField]: passwordVal
        };

        // Merge additional JSON body parameters if configured
        if (settings.tokenPostAdditionalBodyJson?.trim()) {
          try {
            const extra = JSON.parse(settings.tokenPostAdditionalBodyJson.trim());
            bodyObj = { ...bodyObj, ...extra };
          } catch (e) {
            console.warn('[ApiIntegration] Failed to parse additional JSON body:', e);
          }
        }

        const reqHeaders: Record<string, string> = {
          'Accept': 'application/json'
        };

        let reqBody: string;
        if (settings.tokenPostBodyContentType === 'form') {
          reqHeaders['Content-Type'] = 'application/x-www-form-urlencoded';
          const params = new URLSearchParams();
          for (const [k, v] of Object.entries(bodyObj)) {
            params.append(k, String(v));
          }
          reqBody = params.toString();
        } else {
          reqHeaders['Content-Type'] = 'application/json';
          reqBody = JSON.stringify(bodyObj);
        }

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), (settings.timeoutSeconds || 10) * 1000);

        const response = await fetch(tokenUrl, {
          method: 'POST',
          headers: reqHeaders,
          body: reqBody,
          signal: controller.signal
        });
        clearTimeout(timeout);

        if (!response.ok) {
          const errText = await response.text();
          return {
            success: false,
            headers,
            queryParams,
            error: `Login token endpoint returned HTTP ${response.status}: ${errText.slice(0, 300)}`
          };
        }

        const respJson = await response.json();
        const extractPath = settings.tokenPostExtractPath?.trim() || 'token';
        const token = extractNestedValue(respJson, extractPath) || respJson.token || respJson.access_token || respJson.data?.token || respJson.jwt;

        if (!token) {
          return {
            success: false,
            headers,
            queryParams,
            error: `Could not extract token from response at path "${extractPath}". Response: ${JSON.stringify(respJson).slice(0, 300)}`
          };
        }

        const headerName = settings.tokenPostHeaderName?.trim() || 'Authorization';
        const prefix = settings.tokenPostHeaderPrefix ? `${settings.tokenPostHeaderPrefix.trim()} ` : '';
        const headerValue = `${prefix}${token}`.trim();

        const expiresInSec = Number(respJson.expires_in) || 1800;
        memoryTokenCache[cacheKey] = {
          token,
          headerName,
          headerValue,
          cachedAt: Date.now(),
          expiresInMs: (expiresInSec - 60) * 1000
        };

        headers[headerName] = headerValue;
        return { success: true, headers, queryParams, tokenDetails: { token, expiresInSec, rawResponse: respJson } };
      }

      default:
        return { success: true, headers, queryParams };
    }
  } catch (err: any) {
    return {
      success: false,
      headers,
      queryParams,
      error: `Authentication resolution error: ${err.message || String(err)}`
    };
  }
}

/**
 * Builds the structured JSON payload for a weighment transaction based on the user's
 * field mappings (enabled fields, custom parameter renames, casting, and ordinal sequence).
 */
export function buildTransactionPayload(
  tx: WeighmentTransaction,
  settings: ApiIntegrationSettings
): any {
  const mappings = (settings.fieldMappings || [])
    .filter(m => m.enabled)
    .sort((a, b) => (a.ordinal || 0) - (b.ordinal || 0));

  const flatPayload: Record<string, any> = {};

  for (const m of mappings) {
    let rawVal = (tx as any)[m.sourceField];

    // Fallback to default value if empty
    if (rawVal === undefined || rawVal === null || rawVal === '') {
      rawVal = m.defaultValue !== undefined && m.defaultValue !== '' ? m.defaultValue : null;
    }

    // Apply data type casting
    let processedVal: any = rawVal;
    if (rawVal !== null && rawVal !== undefined) {
      switch (m.dataType) {
        case 'number': {
          const parsed = Number(rawVal);
          processedVal = isNaN(parsed) ? 0 : parsed;
          break;
        }
        case 'boolean':
          processedVal = Boolean(rawVal);
          break;
        case 'date_iso':
          try {
            processedVal = new Date(rawVal).toISOString();
          } catch {
            processedVal = String(rawVal);
          }
          break;
        case 'string':
          processedVal = String(rawVal);
          break;
        case 'auto':
        default:
          processedVal = rawVal;
          break;
      }
    }

    const targetKey = m.targetField?.trim() || m.sourceField;
    flatPayload[targetKey] = processedVal;
  }

  // Include user-defined static constants (e.g. weighbridge ID, station code)
  if (settings.staticFields && Array.isArray(settings.staticFields)) {
    for (const sf of settings.staticFields) {
      if (sf.enabled && sf.key?.trim()) {
        let val: any = sf.value;
        if (sf.dataType === 'number') val = Number(sf.value) || 0;
        if (sf.dataType === 'boolean') val = sf.value === 'true' || sf.value === '1';
        flatPayload[sf.key.trim()] = val;
      }
    }
  }

  // Structure output according to selected payload format
  if (settings.payloadFormat === 'nested_data') {
    const wrapperKey = settings.dataWrapperKey?.trim() || 'data';
    return {
      event: 'weighment.transaction_completed',
      timestamp: new Date().toISOString(),
      [wrapperKey]: flatPayload
    };
  } else if (settings.payloadFormat === 'array_wrapped') {
    return [flatPayload];
  }

  // Default 'flat_json'
  return flatPayload;
}

/**
 * Pushes a weighment transaction to the configured external API endpoint.
 * Performs token generation, payload mapping, retries, and comprehensive logging.
 */
export async function dispatchTransactionToApi(
  tx: WeighmentTransaction,
  options?: {
    manual?: boolean;
    config?: ApiIntegrationSettings;
    operatorName?: string;
  }
): Promise<ApiIntegrationLog> {
  const settings = options?.config || DB.getApiIntegrationSettings();
  const operator = options?.operatorName || tx.operatorName || 'System';

  const startTime = Date.now();
  const endpointUrl = settings.pushEndpointUrl?.trim();

  // If integration is disabled and this wasn't an explicit manual retry
  if (!settings.enabled && !options?.manual) {
    const skippedLog: ApiIntegrationLog = {
      id: `apilog_${Date.now()}`,
      timestamp: new Date().toISOString(),
      transactionId: tx.id,
      transactionNo: tx.transactionNo,
      vehicleNumber: tx.vehicleNumber,
      endpointUrl: endpointUrl || 'N/A',
      httpMethod: settings.httpMethod || 'POST',
      statusCode: 0,
      status: 'simulated',
      durationMs: 0,
      credentialType: settings.credentialType,
      payloadSent: null,
      responseBody: 'API Integration is currently disabled in System Settings.',
      errorMessage: 'Integration Disabled'
    };
    DB.updateTransactionApiStatus(tx.id, 'skipped', 'API Integration Disabled');
    return skippedLog;
  }

  if (!endpointUrl) {
    const noUrlLog: ApiIntegrationLog = {
      id: `apilog_${Date.now()}`,
      timestamp: new Date().toISOString(),
      transactionId: tx.id,
      transactionNo: tx.transactionNo,
      vehicleNumber: tx.vehicleNumber,
      endpointUrl: 'Empty Endpoint URL',
      httpMethod: settings.httpMethod || 'POST',
      statusCode: 400,
      status: 'failed',
      durationMs: 0,
      credentialType: settings.credentialType,
      payloadSent: null,
      responseBody: '',
      errorMessage: 'Push Endpoint URL is not configured.'
    };
    DB.addApiIntegrationLog(noUrlLog);
    DB.updateTransactionApiStatus(tx.id, 'failed', 'Missing Push Endpoint URL');
    return noUrlLog;
  }

  const payload = buildTransactionPayload(tx, settings);

  // Resolve auth credentials
  let authResult = await resolveApiAuthHeaders(settings);
  if (!authResult.success) {
    const authFailedLog: ApiIntegrationLog = {
      id: `apilog_${Date.now()}`,
      timestamp: new Date().toISOString(),
      transactionId: tx.id,
      transactionNo: tx.transactionNo,
      vehicleNumber: tx.vehicleNumber,
      endpointUrl,
      httpMethod: settings.httpMethod || 'POST',
      statusCode: 401,
      status: 'failed',
      durationMs: Date.now() - startTime,
      credentialType: settings.credentialType,
      payloadSent: payload,
      responseBody: '',
      errorMessage: authResult.error || 'Failed to generate API token'
    };
    DB.addApiIntegrationLog(authFailedLog);
    DB.updateTransactionApiStatus(tx.id, 'failed', authResult.error);
    return authFailedLog;
  }

  // Construct target URL with query params if any
  let finalUrl = endpointUrl;
  if (Object.keys(authResult.queryParams).length > 0) {
    const urlObj = new URL(endpointUrl);
    for (const [k, v] of Object.entries(authResult.queryParams)) {
      urlObj.searchParams.append(k, v);
    }
    finalUrl = urlObj.toString();
  }

  // Merge headers: Default JSON + Custom configured headers + Auth headers
  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    ...authResult.headers
  };

  if (settings.customHeaders && Array.isArray(settings.customHeaders)) {
    for (const ch of settings.customHeaders) {
      if (ch.enabled && ch.key?.trim()) {
        requestHeaders[ch.key.trim()] = ch.value || '';
      }
    }
  }

  const maxAttempts = Math.max(1, (settings.retryAttempts || 0) + 1);
  let attempt = 0;
  let lastError = '';
  let lastStatusCode = 0;
  let lastResponseBody = '';

  while (attempt < maxAttempts) {
    attempt++;
    const attemptStartTime = Date.now();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), (settings.timeoutSeconds || 10) * 1000);

      const response = await fetch(finalUrl, {
        method: settings.httpMethod || 'POST',
        headers: requestHeaders,
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      clearTimeout(timeout);

      lastStatusCode = response.status;
      lastResponseBody = await response.text();

      // If 401 Unauthorized occurs on token-based auth, try refreshing token once
      if (response.status === 401 && (settings.credentialType === 'token_basic_auth' || settings.credentialType === 'token_post_body') && attempt < maxAttempts) {
        console.warn('[ApiIntegration] Received 401 Unauthorized. Forcing token refresh and retrying...');
        const refreshAuth = await resolveApiAuthHeaders(settings, true);
        if (refreshAuth.success) {
          Object.assign(requestHeaders, refreshAuth.headers);
          continue; // Retry loop with fresh token
        }
      }

      if (response.ok) {
        const successLog: ApiIntegrationLog = {
          id: `apilog_${Date.now()}`,
          timestamp: new Date().toISOString(),
          transactionId: tx.id,
          transactionNo: tx.transactionNo,
          vehicleNumber: tx.vehicleNumber,
          endpointUrl: finalUrl,
          httpMethod: settings.httpMethod || 'POST',
          statusCode: response.status,
          status: 'success',
          durationMs: Date.now() - startTime,
          credentialType: settings.credentialType,
          requestHeaders: maskSensitiveHeaders(requestHeaders),
          payloadSent: payload,
          responseBody: lastResponseBody.slice(0, 2000),
          attempt
        };

        DB.addApiIntegrationLog(successLog);
        DB.updateTransactionApiStatus(tx.id, 'pushed');
        DB.logAction(
          operator,
          'System',
          'API Transaction Push',
          'Integration',
          `Successfully pushed Docket ${tx.transactionNo} to ${endpointUrl}. HTTP ${response.status} (${successLog.durationMs}ms)`
        );

        return successLog;
      } else {
        lastError = `API Endpoint returned HTTP ${response.status}`;
      }
    } catch (err: any) {
      lastError = err.name === 'AbortError' ? `Timeout after ${settings.timeoutSeconds}s` : (err.message || String(err));
      lastStatusCode = 0;
    }

    // Delay briefly before next retry
    if (attempt < maxAttempts) {
      await new Promise(r => setTimeout(r, 1000 * attempt));
    }
  }

  // All attempts failed
  const failedLog: ApiIntegrationLog = {
    id: `apilog_${Date.now()}`,
    timestamp: new Date().toISOString(),
    transactionId: tx.id,
    transactionNo: tx.transactionNo,
    vehicleNumber: tx.vehicleNumber,
    endpointUrl: finalUrl,
    httpMethod: settings.httpMethod || 'POST',
    statusCode: lastStatusCode,
    status: 'failed',
    durationMs: Date.now() - startTime,
    credentialType: settings.credentialType,
    requestHeaders: maskSensitiveHeaders(requestHeaders),
    payloadSent: payload,
    responseBody: lastResponseBody.slice(0, 2000),
    errorMessage: `${lastError} (after ${attempt} attempt${attempt > 1 ? 's' : ''})`,
    attempt
  };

  DB.addApiIntegrationLog(failedLog);
  DB.updateTransactionApiStatus(tx.id, 'failed', failedLog.errorMessage);
  DB.logAction(
    operator,
    'System',
    'API Push Failure',
    'Integration',
    `Failed to push Docket ${tx.transactionNo} to ${endpointUrl}. Error: ${failedLog.errorMessage}`
  );

  return failedLog;
}

/**
 * Executes an end-to-end test of the API integration configuration:
 *  1. Verifies and tests token generation (if applicable)
 *  2. Generates payload using sample or latest real transaction data
 *  3. Dispatches payload to external endpoint and returns complete diagnostic details
 */
export async function testApiIntegrationConnection(
  config: ApiIntegrationSettings
): Promise<{
  success: boolean;
  message: string;
  tokenStep?: {
    success: boolean;
    durationMs: number;
    tokenPreview?: string;
    details?: any;
    error?: string;
  };
  pushStep: ApiIntegrationLog;
  payloadPreview: any;
}> {
  const startTime = Date.now();
  let tokenStepResult: any = undefined;

  // Step 1: Token Generation Test
  if (config.credentialType === 'token_basic_auth' || config.credentialType === 'token_post_body') {
    const tokenStart = Date.now();
    const tokenAuth = await resolveApiAuthHeaders(config, true); // Force refresh to test endpoint live
    tokenStepResult = {
      success: tokenAuth.success,
      durationMs: Date.now() - tokenStart,
      tokenPreview: tokenAuth.tokenDetails?.token ? `${String(tokenAuth.tokenDetails.token).slice(0, 16)}...` : undefined,
      details: tokenAuth.tokenDetails,
      error: tokenAuth.error
    };

    if (!tokenAuth.success) {
      const mockTx: WeighmentTransaction = getSampleTransaction();
      const payloadPreview = buildTransactionPayload(mockTx, config);
      const failedPush: ApiIntegrationLog = {
        id: `test_${Date.now()}`,
        timestamp: new Date().toISOString(),
        transactionNo: mockTx.transactionNo,
        vehicleNumber: mockTx.vehicleNumber,
        endpointUrl: config.pushEndpointUrl || '',
        httpMethod: config.httpMethod || 'POST',
        statusCode: 401,
        status: 'failed',
        durationMs: Date.now() - startTime,
        credentialType: config.credentialType,
        payloadSent: payloadPreview,
        responseBody: '',
        errorMessage: `Token Generation Failed: ${tokenAuth.error}`
      };

      return {
        success: false,
        message: `Token generation step failed: ${tokenAuth.error}`,
        tokenStep: tokenStepResult,
        pushStep: failedPush,
        payloadPreview
      };
    }
  }

  // Step 2: Push Test Payload
  const tx = getSampleTransaction();
  const pushStep = await dispatchTransactionToApi(tx, { manual: true, config, operatorName: 'Admin (Test)' });
  const payloadPreview = buildTransactionPayload(tx, config);

  return {
    success: pushStep.status === 'success',
    message: pushStep.status === 'success' 
      ? `Successfully connected! API endpoint responded with HTTP ${pushStep.statusCode} (${pushStep.durationMs}ms)`
      : `Connection test failed: ${pushStep.errorMessage || 'HTTP ' + pushStep.statusCode}`,
    tokenStep: tokenStepResult,
    pushStep,
    payloadPreview
  };
}

/**
 * Returns a real transaction from DB if available, otherwise generates a rich sample docket.
 */
function getSampleTransaction(): WeighmentTransaction {
  const txs = DB.getTransactions();
  if (txs && txs.length > 0) {
    const completed = txs.filter(t => t.status === 'Completed' && !t.isCancelled);
    if (completed.length > 0) {
      return completed[0];
    }
    return txs[0];
  }

  return {
    id: 'tx_sample_test',
    transactionNo: 'WB-20260924-TEST',
    vehicleNumber: 'MH-12-AB-9999',
    rfidTag: 'E280116060000204',
    customerName: 'UltraTech Cement Works Ltd',
    materialName: 'High Grade Silica Sand',
    transporterName: 'Blue Dart Logistics Corp',
    driverName: 'Rajesh Kumar Verma',
    processType: 'Standard',
    weighingProcess: 'Inbound',
    firstWeight: 42500,
    secondWeight: 14200,
    netWeight: 28300,
    firstWeightTime: new Date(Date.now() - 3600000).toISOString(),
    secondWeightTime: new Date().toISOString(),
    status: 'Completed',
    operatorName: 'admin',
    remarks: 'Verified axle scale, tarpaulin sealed, dispatch test voucher',
    source: 'Quarry Pit #4',
    destination: 'Silo Yard North Berth',
    contractCode: 'CNT-2026-001',
    udf1: 'PO-88992',
    udf2: 'SEAL-4411',
    udf3: 'Bay 3'
  };
}

/**
 * Masks sensitive authorization headers so they don't leak passwords or full tokens in log viewers.
 */
function maskSensitiveHeaders(headers: Record<string, string>): Record<string, string> {
  const masked: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    const lower = k.toLowerCase();
    if (lower === 'authorization' || lower.includes('key') || lower.includes('secret') || lower.includes('token')) {
      if (v.startsWith('Bearer ') && v.length > 15) {
        masked[k] = `Bearer ${v.slice(7, 13)}...${v.slice(-4)}`;
      } else if (v.startsWith('Basic ') && v.length > 10) {
        masked[k] = 'Basic [MASKED]';
      } else if (v.length > 8) {
        masked[k] = `${v.slice(0, 4)}...${v.slice(-4)}`;
      } else {
        masked[k] = '[MASKED]';
      }
    } else {
      masked[k] = v;
    }
  }
  return masked;
}
