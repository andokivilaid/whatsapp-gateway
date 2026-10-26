import { config } from '../config.js';

const pathParameter = (name: string) => ({
  name,
  in: 'path',
  required: true,
  schema: { type: 'string' },
});

const accountParameter = pathParameter('accountId');
const groupParameter = pathParameter('groupId');
const endpointParameter = pathParameter('endpointId');
const deliveryParameter = pathParameter('deliveryId');
const commandParameter = pathParameter('commandId');
const keyParameter = pathParameter('keyId');
const androidInstanceParameter = pathParameter('instanceId');
const idempotencyParameter = {
  name: 'Idempotency-Key', in: 'header', required: false,
  description: 'Client-generated retry key, unique per tenant and durable command.',
  schema: { type: 'string', maxLength: 200 },
};

const jsonBody = (schema: Record<string, unknown>) => ({
  required: true,
  content: { 'application/json': { schema } },
});

const object = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: 'object', properties, ...(required.length ? { required } : {}),
});

const jsonResponse = (description: string, schema: Record<string, unknown>) => ({
  description,
  content: { 'application/json': { schema } },
});

const commandResponse = (description: string) => jsonResponse(description, { $ref: '#/components/schemas/CommandEnvelope' });

export const openApiDocument = {
  openapi: '3.1.0',
  info: {
    title: 'Kortix WhatsApp Gateway API',
    version: '0.1.0',
    description: 'A multi-tenant WhatsApp gateway supporting durable Baileys linked devices and provider-backed native Android runtimes.',
  },
  servers: [{ url: config.PUBLIC_BASE_URL, description: 'Configured gateway' }],
  tags: [
    { name: 'System' },
    { name: 'Accounts' },
    { name: 'Android' },
    { name: 'Pairing' },
    { name: 'Messages' },
    { name: 'Groups' },
    { name: 'Baileys' },
    { name: 'Webhooks' },
    { name: 'API keys' },
  ],
  components: {
    securitySchemes: {
      apiKey: { type: 'apiKey', in: 'header', name: 'X-API-Key', description: 'Scoped Better Auth API key beginning with wag_' },
      session: { type: 'apiKey', in: 'cookie', name: 'better-auth.session_token', description: 'Better Auth browser session' },
    },
    schemas: {
      CommandEnvelope: object({
        command_id: { type: 'string', examples: ['cmd_0123456789abcdef'] },
        account_id: { type: 'string', examples: ['wa_0123456789abcdef'] },
        type: { type: 'string', examples: ['socket.action'] },
        status: { type: 'string', enum: ['pending', 'processing', 'completed', 'failed'] },
        result: { type: ['object', 'array', 'string', 'number', 'boolean', 'null'] },
        error: { type: ['string', 'null'] },
        attempt_count: { type: 'integer', minimum: 0 },
        idempotency_key: { type: ['string', 'null'] },
        created_at: { type: 'string', format: 'date-time' },
        updated_at: { type: 'string', format: 'date-time' },
        completed_at: { type: ['string', 'null'], format: 'date-time' },
      }, ['command_id', 'account_id', 'type', 'status', 'result', 'error', 'attempt_count', 'idempotency_key', 'created_at', 'updated_at', 'completed_at']),
      Error: object({
        error: { type: 'string' },
        message: { type: 'string' },
      }, ['error', 'message']),
      WebhookDeliverySummary: object({
        id: { type: 'string', examples: ['whd_0123456789abcdef'] },
        endpointId: { type: 'string', examples: ['whe_0123456789abcdef'] },
        eventId: { type: 'string', examples: ['evt_0123456789abcdef'] },
        status: {
          type: 'string',
          enum: ['pending', 'processing', 'delivered', 'retrying', 'dead_letter'],
          description: 'Current durable delivery state.',
        },
        attemptCount: { type: 'integer', minimum: 0, description: 'Number of HTTP attempts already made.' },
        nextAttemptAt: {
          type: ['string', 'null'],
          format: 'date-time',
          description: 'When a pending or retrying delivery is next eligible to run.',
        },
        lastStatusCode: {
          type: ['integer', 'null'],
          minimum: 100,
          maximum: 599,
          description: 'Most recent receiver HTTP status, when an HTTP response was received.',
        },
        lastResponse: {
          type: ['string', 'null'],
          description: 'Most recent receiver response body, capped at 4096 characters.',
        },
        lastError: {
          type: ['string', 'null'],
          description: 'Exact latest failure reason, including receiver status and response body or the transport error.',
        },
        deliveredAt: { type: ['string', 'null'], format: 'date-time' },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' },
        endpoint: object({
          id: { type: 'string' },
          url: { type: 'string', format: 'uri' },
          description: { type: ['string', 'null'] },
        }, ['id', 'url', 'description']),
        event: object({
          id: { type: 'string' },
          type: { type: 'string', examples: ['message.received'] },
          accountId: { type: 'string' },
          occurredAt: { type: 'string', format: 'date-time' },
        }, ['id', 'type', 'accountId', 'occurredAt']),
      }, [
        'id', 'endpointId', 'eventId', 'status', 'attemptCount', 'nextAttemptAt',
        'lastStatusCode', 'lastResponse', 'lastError', 'deliveredAt', 'createdAt',
        'updatedAt', 'endpoint', 'event',
      ]),
      WebhookDeliveryDetail: {
        allOf: [
          { $ref: '#/components/schemas/WebhookDeliverySummary' },
          object({
            event: object({
              id: { type: 'string' },
              tenantId: { type: 'string' },
              accountId: { type: 'string' },
              sequence: { type: 'integer', minimum: 0 },
              type: { type: 'string', examples: ['message.received'] },
              data: { type: 'object', additionalProperties: true },
              occurredAt: { type: 'string', format: 'date-time' },
            }, ['id', 'tenantId', 'accountId', 'sequence', 'type', 'data', 'occurredAt']),
          }, ['event']),
        ],
      },
      WebhookDeliveryPage: object({
        data: { type: 'array', items: { $ref: '#/components/schemas/WebhookDeliverySummary' } },
        next_before: { type: ['string', 'null'], format: 'date-time' },
      }, ['data', 'next_before']),
    },
  },
  security: [{ apiKey: [] }, { session: [] }],
  paths: {
    '/health': {
      get: { tags: ['System'], summary: 'Process liveness check', security: [], responses: { '200': { description: 'Gateway process is alive' } } },
    },
    '/health/ready': {
      get: { tags: ['System'], summary: 'Database readiness check', security: [], responses: { '200': { description: 'Gateway and PostgreSQL are ready' }, '503': { description: 'PostgreSQL is unavailable' } } },
    },
    '/openapi.json': {
      get: { tags: ['System'], summary: 'OpenAPI 3.1 document', security: [], responses: { '200': { description: 'OpenAPI JSON' } } },
    },
    '/docs': {
      get: { tags: ['System'], summary: 'Interactive Scalar API reference', security: [], responses: { '200': { description: 'Scalar HTML application' } } },
    },
    '/v1/skill.md': {
      get: { tags: ['API keys'], summary: 'Download the generic agent skill', security: [], responses: { '200': { description: 'SKILL.md' } } },
    },
    '/v1/chat.md': {
      get: { tags: ['API keys'], summary: 'How to converse naturally on WhatsApp', security: [], responses: { '200': { description: 'Conversational skill Markdown' } } },
    },
    '/v1/capabilities.md': {
      get: { tags: ['API keys'], summary: 'Compact token-efficient capability map', security: [], responses: { '200': { description: 'Capability Markdown' } } },
    },
    '/v1/mcp/manifest': {
      get: {
        tags: ['System'],
        summary: 'List the Kortix mobile and WhatsApp agent tool registry',
        security: [],
        responses: { '200': { description: 'Tool schemas, confirmation policy, annotations, and executor boundary' } },
      },
    },
    '/mcp': {
      post: {
        tags: ['System'],
        summary: 'Stateless MCP Streamable HTTP endpoint',
        description: 'Use Authorization: Bearer wag_... or X-API-Key. REST permission and account scoping are enforced again for every tool execution.',
        responses: {
          '200': { description: 'MCP JSON-RPC response' },
          '401': { description: 'Missing or invalid gateway credential' },
          '403': { description: 'Credential lacks permission for the requested operation' },
        },
      },
    },
    '/v1/baileys-actions': {
      get: {
        tags: ['Baileys'], summary: 'List every managed Baileys socket action',
        responses: { '200': { description: 'Action name, socket method, ordered arguments, description, and required permission' } },
      },
    },
    '/v1/accounts/{accountId}/actions/{action}': {
      post: {
        tags: ['Baileys'], summary: 'Durably execute a managed Baileys socket action',
        parameters: [accountParameter, pathParameter('action'), idempotencyParameter],
        requestBody: jsonBody(object({ args: { type: 'array', items: {}, default: [] } }, ['args'])),
        responses: {
          '200': commandResponse('Action reached a completed or failed terminal state'), '202': commandResponse('Action is pending or processing'),
          '409': jsonResponse('Idempotency key was reused for different work', { $ref: '#/components/schemas/Error' }),
          '403': { description: 'Missing action-specific permission' }, '404': { description: 'Account or action not found' },
        },
      },
    },
    '/v1/commands/{commandId}': {
      get: {
        tags: ['Baileys'], summary: 'Get or long-poll a durable command', parameters: [commandParameter, { name: 'wait_seconds', in: 'query', schema: { type: 'integer', minimum: 0, maximum: 30, default: 0 } }],
        responses: { '200': commandResponse('Pending, processing, completed, or failed command'), '404': { description: 'Command not found' } },
      },
    },
    '/v1/events': {
      get: {
        tags: ['Webhooks'], summary: 'List normalized durable WhatsApp events', parameters: [
          { name: 'account_id', in: 'query', schema: { type: 'string' } },
          { name: 'type', in: 'query', schema: { type: 'string' } },
          { name: 'after_sequence', in: 'query', schema: { type: 'integer', minimum: 0 } },
          { name: 'since', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 500, default: 100 } },
        ], responses: { '200': { description: 'Ordered events and next sequence cursor' } },
      },
    },
    '/v1/api-keys': {
      get: { tags: ['API keys'], summary: 'List account and connection API keys', responses: { '200': { description: 'Safe API-key metadata' }, '403': { description: 'Owner session required' } } },
      post: {
        tags: ['API keys'], summary: 'Create an account- or connection-scoped API key',
        requestBody: jsonBody(object({
          name: { type: 'string' }, scope: { type: 'string', enum: ['account', 'connection'], default: 'connection' },
          account_id: { type: 'string' }, expires_in_seconds: { type: ['integer', 'null'], minimum: 86_400, maximum: 31_536_000 },
          permissions: { type: 'object', additionalProperties: { type: 'array', items: { type: 'string' } } },
        }, ['name', 'scope'])),
        responses: { '201': { description: 'Plaintext API key returned once' }, '403': { description: 'Owner session required' } },
      },
    },
    '/v1/api-keys/{keyId}': {
      delete: { tags: ['API keys'], summary: 'Revoke an API key', parameters: [keyParameter], responses: { '204': { description: 'Revoked' }, '404': { description: 'Not found' } } },
    },
    '/v1/accounts': {
      get: { tags: ['Accounts'], summary: 'List accessible WhatsApp accounts', responses: { '200': { description: 'Accounts' } } },
      post: {
        tags: ['Accounts'], summary: 'Create a WhatsApp account connection',
        requestBody: jsonBody(object({ display_name: { type: 'string', maxLength: 80 }, phone_number: { type: 'string' } }, ['display_name'])),
        responses: { '201': { description: 'Account created' } },
      },
    },
    '/v1/accounts/{accountId}': {
      get: { tags: ['Accounts'], summary: 'Get an account', parameters: [accountParameter], responses: { '200': { description: 'Account' }, '404': { description: 'Not found' } } },
      delete: {
        tags: ['Accounts'],
        summary: 'Permanently delete a disconnected connection',
        description: 'Removes the account row and cascaded local data. Requires status disconnected; end the session first with DELETE /v1/accounts/{accountId}/session. Scrubs this id from webhook account_ids and deletes connection-scoped API keys for this account. Android instances are unlinked, not deleted.',
        parameters: [accountParameter],
        responses: {
          '204': { description: 'Connection deleted' },
          '403': { description: 'Connection-scoped key cannot delete' },
          '404': { description: 'Not found' },
          '409': { description: 'Connection is not disconnected' },
        },
      },
    },

    '/v1/accounts/{accountId}/status': {
      get: { tags: ['Accounts'], summary: 'Get connection and pairing status', description: 'General status is safe for API keys; pairing credentials are returned only to the signed-in owner or by an explicit pairing operation.', parameters: [accountParameter], responses: { '200': { description: 'Current status' } } },
    },
    '/v1/android/instances': {
      get: {
        tags: ['Android'],
        summary: 'List native Android WhatsApp runtimes',
        responses: { '200': { description: 'Tenant Android instances with secrets omitted' } },
      },
      post: {
        tags: ['Android'],
        summary: 'Clone and provision a native Android runtime from the configured golden snapshot',
        description: 'This synchronous operation can take several minutes. The response returns unique noVNC and control credentials once. Retry with the same Idempotency-Key to avoid duplicate sandboxes.',
        parameters: [idempotencyParameter],
        requestBody: jsonBody(object({
          display_name: { type: 'string', minLength: 1, maxLength: 100, default: 'WhatsApp Android' },
          account_id: { type: 'string', description: 'Optional Baileys account to bind as this Android primary device companion' },
          proxy_url: { type: 'string', format: 'uri', description: 'Optional write-only stable HTTP(S) proxy override' },
        })),
        responses: {
          '201': { description: 'Android runtime ready; credentials returned once' },
          '200': { description: 'Existing idempotent runtime record' },
          '502': { description: 'Provider provisioning failed; the failed record remains inspectable' },
          '503': { description: 'Android runtime provider is disabled' },
        },
      },
    },
    '/v1/android/instances/{instanceId}': {
      get: {
        tags: ['Android'],
        summary: 'Get a native Android runtime',
        parameters: [androidInstanceParameter],
        responses: { '200': { description: 'Android runtime without credentials' }, '404': { description: 'Not found' } },
      },
      delete: {
        tags: ['Android'],
        summary: 'Gracefully power off Android and delete its provider sandbox',
        parameters: [androidInstanceParameter],
        responses: { '204': { description: 'Runtime deleted' }, '404': { description: 'Not found' }, '502': { description: 'Provider deletion failed' } },
      },
    },
    '/v1/android/instances/{instanceId}/status': {
      get: {
        tags: ['Android'],
        summary: 'Refresh provider, Android, and native WhatsApp health',
        parameters: [androidInstanceParameter],
        responses: { '200': { description: 'Persisted instance plus live health' }, '404': { description: 'Not found' } },
      },
    },
    '/v1/android/instances/{instanceId}/actions': {
      post: {
        tags: ['Android'],
        summary: 'Run a bounded native Android action through the in-guest control service',
        description: 'Native WhatsApp send/open, Appium UI selectors, notification retrieval, proxy verification, screenshots, and bounded inputs. Arbitrary shell execution is not exposed.',
        parameters: [androidInstanceParameter],
        requestBody: jsonBody(object({
          type: {
            type: 'string',
            enum: [
              'whatsapp.launch',
              'whatsapp.compose',
              'whatsapp.open_chat',
              'whatsapp.send_text',
              'whatsapp.force_stop',
              'apps.list',
              'app.open',
              'url.open',
              'notifications.list',
              'notifications.open_shade',
              'network.egress',
              'screen.screenshot',
              'ui.dump',
              'ui.source',
              'ui.find',
              'ui.find_all',
              'ui.click',
              'ui.set_value',
              'input.tap',
              'input.long_press',
              'input.swipe',
              'input.text',
              'input.keyevent',
              'clipboard.set',
              'clipboard.paste',
              'share.text',
            ],
          },
        }, ['type'])),
        responses: { '200': { description: 'Action result' }, '400': { description: 'Invalid or unsupported action' }, '409': { description: 'Instance is not ready' } },
      },
    },
    '/v1/android/instances/{instanceId}/start': {
      post: {
        tags: ['Android'],
        summary: 'Start the sandbox and wait for Android to boot',
        parameters: [androidInstanceParameter],
        responses: { '200': { description: 'Runtime and live health' }, '502': { description: 'Provider start failed' } },
      },
    },
    '/v1/android/instances/{instanceId}/stop': {
      post: {
        tags: ['Android'],
        summary: 'Gracefully power off Android before stopping the sandbox',
        parameters: [androidInstanceParameter],
        responses: { '200': { description: 'Stopped runtime' }, '502': { description: 'Provider stop failed' } },
      },
    },
    '/v1/android/instances/{instanceId}/upgrade': {
      post: {
        tags: ['Android'],
        summary: 'Upgrade the bounded in-guest Android control agent',
        description: 'Replaces and restarts only the authenticated controller and preserves Android userdata, WhatsApp enrollment, proxy, and per-instance credentials.',
        parameters: [androidInstanceParameter],
        responses: {
          '200': { description: 'Controller upgraded and live health verified' },
          '409': { description: 'Runtime or encrypted credentials are unavailable' },
          '502': { description: 'Provider upgrade failed' },
        },
      },
    },
    '/v1/accounts/{accountId}/pair/qr': {
      post: {
        tags: ['Pairing'], summary: 'Start linked-device QR pairing', parameters: [accountParameter],
        requestBody: jsonBody(object({})),
        responses: { '200': { description: 'Fresh QR data URL' }, '202': { description: 'Pairing socket is starting' } },
      },
    },
    '/v1/accounts/{accountId}/pair/code': {
      post: {
        tags: ['Pairing'], summary: 'Request an eight-character phone pairing code', parameters: [accountParameter, idempotencyParameter],
        requestBody: jsonBody(object({ phone_number: { type: 'string', description: 'E.164 phone number' } }, ['phone_number'])),
        responses: { '200': commandResponse('Pairing request reached a terminal state'), '202': commandResponse('Pairing request is queued') },
      },
    },
    '/v1/accounts/{accountId}/session': {
      delete: { tags: ['Pairing'], summary: 'Log out and delete the linked-device session', parameters: [accountParameter, idempotencyParameter], responses: { '200': commandResponse('Disconnect reached a terminal state'), '202': commandResponse('Disconnect is queued') } },
    },
    '/v1/accounts/{accountId}/chats': {
      get: { tags: ['Messages'], summary: 'List synchronized chats', parameters: [accountParameter, { name: 'q', in: 'query', schema: { type: 'string' } }, { name: 'unread', in: 'query', schema: { type: 'boolean' } }, { name: 'archived', in: 'query', schema: { type: 'boolean' } }], responses: { '200': { description: 'Chats' } } },
    },
    '/v1/accounts/{accountId}/contacts': {
      get: { tags: ['Messages'], summary: 'List synchronized contacts', parameters: [accountParameter, { name: 'q', in: 'query', schema: { type: 'string' } }], responses: { '200': { description: 'Contacts' } } },
    },
    '/v1/accounts/{accountId}/messages': {
      get: {
        tags: ['Messages'], summary: 'List synchronized messages', parameters: [
          accountParameter,
          { name: 'chat_jid', in: 'query', schema: { type: 'string' }, description: 'Phone JID, @lid or group JID. A @lid with a known phone pairing resolves to the same chat as the phone JID.' },
          { name: 'before', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 200, default: 50 } },
          { name: 'unread', in: 'query', schema: { type: 'boolean' } },
          { name: 'direction', in: 'query', schema: { type: 'string', enum: ['inbound', 'outbound'] } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'type', in: 'query', schema: { type: 'string' } },
          { name: 'sender_jid', in: 'query', schema: { type: 'string' }, description: 'Phone JID or @lid; resolved like chat_jid.' },
          { name: 'message_id', in: 'query', schema: { type: 'string' }, description: 'Exact match on the gateway or WhatsApp message id' },
          { name: 'since', in: 'query', schema: { type: 'string', format: 'date-time' } },
        ], responses: { '200': { description: 'Messages and pagination cursor' } },
      },
      post: {
        tags: ['Messages'], summary: 'Send text or rich Baileys content', parameters: [accountParameter, idempotencyParameter],
        requestBody: jsonBody(object({
          to: { type: 'string', description: 'E.164 phone number or WhatsApp JID' },
          text: { type: 'string' },
          content: { type: 'object', additionalProperties: true },
          quoted_message_id: { type: 'string', description: 'Send as a reply quoting this stored message: the gateway id (msg_…) or the WhatsApp message id. If it is not found the message is sent unquoted.' },
        }, ['to'])),
        responses: { '200': commandResponse('Message command reached a terminal state'), '202': commandResponse('Message is durably queued'), '409': { description: 'Idempotency conflict' } },
      },
    },
    '/v1/accounts/{accountId}/messages/{messageId}/media': {
      get: {
        tags: ['Messages'],
        summary: 'Download decrypted media for a message',
        description: 'Returns the raw decrypted bytes of the image, video, audio, sticker, or document attached to a message, with the original content-type. Add ?download=1 to force a file download. Returns 502 if WhatsApp no longer hosts the media (refresh it with the messages.media.refresh action first).',
        parameters: [
          accountParameter,
          { name: 'messageId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'download', in: 'query', schema: { type: 'string', enum: ['1'] } },
        ],
        responses: {
          '200': { description: 'Raw media bytes', content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } } },
          '404': { description: 'Message not found or has no downloadable media' },
          '502': { description: 'Media expired or could not be downloaded' },
        },
      },
    },
    '/v1/accounts/{accountId}/messages/media': {
      post: {
        tags: ['Messages'],
        summary: 'Send a local file as media',
        description: 'multipart/form-data upload. Fields: to (phone or JID), file (binary, max 32 MiB), optional caption, kind (image|video|audio|sticker|document, auto-detected from the MIME type), voice=true to send audio as a voice note, and quoted_message_id (gateway msg_… or WhatsApp message id) to send it as a reply.',
        parameters: [accountParameter, idempotencyParameter],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: object({
                to: { type: 'string' },
                file: { type: 'string', format: 'binary' },
                caption: { type: 'string' },
                kind: { type: 'string', enum: ['image', 'video', 'audio', 'sticker', 'document'] },
                voice: { type: 'string', enum: ['true', 'false'] },
                quoted_message_id: { type: 'string', description: 'Quote this stored message (gateway or WhatsApp id); sent unquoted if not found.' },
              }, ['to', 'file']),
            },
          },
        },
        responses: {
          '200': commandResponse('Media send reached a terminal state'),
          '202': commandResponse('Media send is durably queued'),
          '413': { description: 'File exceeds the send limit' },
        },
      },
    },
    '/v1/accounts/{accountId}/messages/{messageId}/reaction': {
      post: {
        tags: ['Messages'], summary: 'React to a message',
        parameters: [accountParameter, pathParameter('messageId'), idempotencyParameter],
        requestBody: jsonBody(object({ emoji: { type: 'string', description: 'Emoji to apply; empty string removes the reaction.' } }, ['emoji'])),
        responses: { '200': commandResponse('Reaction reached a terminal state'), '202': commandResponse('Reaction is queued'), '404': { description: 'Message not found' } },
      },
    },
    '/v1/accounts/{accountId}/messages/{messageId}/read': {
      post: {
        tags: ['Messages'], summary: 'Mark a message as read',
        parameters: [accountParameter, pathParameter('messageId'), idempotencyParameter],
        responses: { '200': commandResponse('Read receipt reached a terminal state'), '202': commandResponse('Read receipt is queued'), '404': { description: 'Message not found' } },
      },
    },
    '/v1/accounts/{accountId}/chats/{chatJid}': {
      patch: {
        tags: ['Messages'], summary: 'Update chat state (archive, pin, mute, read)',
        parameters: [accountParameter, pathParameter('chatJid'), idempotencyParameter],
        requestBody: jsonBody(object({
          archived: { type: 'boolean' },
          pinned: { type: 'boolean' },
          muted: { type: 'boolean' },
          mute_seconds: { type: 'integer', minimum: 1 },
          read: { type: 'boolean' },
        })),
        responses: { '200': commandResponse('Chat update reached a terminal state'), '202': commandResponse('Chat update is queued') },
      },
    },
    '/v1/accounts/{accountId}/presence': {
      post: {
        tags: ['Messages'], summary: 'Broadcast presence',
        parameters: [accountParameter, idempotencyParameter],
        requestBody: jsonBody(object({
          state: { type: 'string', enum: ['available', 'unavailable', 'composing', 'recording', 'paused'] },
          to: { type: 'string', description: 'Optional chat JID to scope typing/recording presence to.' },
        }, ['state'])),
        responses: { '200': commandResponse('Presence reached a terminal state'), '202': commandResponse('Presence is queued') },
      },
    },
    '/v1/accounts/{accountId}/groups': {
      get: { tags: ['Groups'], summary: 'List synchronized groups', parameters: [accountParameter, { name: 'q', in: 'query', schema: { type: 'string' } }], responses: { '200': { description: 'Groups' } } },
      post: {
        tags: ['Groups'], summary: 'Create a group', parameters: [accountParameter, idempotencyParameter],
        requestBody: jsonBody(object({ subject: { type: 'string' }, participants: { type: 'array', items: { type: 'string' }, minItems: 1 } }, ['subject', 'participants'])),
        responses: { '200': commandResponse('Group command reached a terminal state'), '202': commandResponse('Group creation is durably queued'), '409': { description: 'Idempotency conflict' } },
      },
    },
    '/v1/accounts/{accountId}/groups/{groupId}': {
      patch: {
        tags: ['Groups'], summary: 'Update a group subject or description', parameters: [accountParameter, groupParameter, idempotencyParameter],
        requestBody: jsonBody(object({ subject: { type: 'string' }, description: { type: 'string' } })),
        responses: { '200': commandResponse('Group update reached a terminal state'), '202': commandResponse('Update is queued'), '409': { description: 'Idempotency conflict' } },
      },
    },
    '/v1/accounts/{accountId}/groups/{groupId}/participants': {
      post: {
        tags: ['Groups'], summary: 'Add, remove, promote, or demote group participants', parameters: [accountParameter, groupParameter, idempotencyParameter],
        requestBody: jsonBody(object({ participants: { type: 'array', items: { type: 'string' }, minItems: 1 }, action: { type: 'string', enum: ['add', 'remove', 'promote', 'demote'], default: 'add' } }, ['participants'])),
        responses: { '200': commandResponse('Participant update reached a terminal state'), '202': commandResponse('Update is queued'), '409': { description: 'Idempotency conflict' } },
      },
    },
    '/v1/accounts/{accountId}/groups/{groupId}/participants/{participantId}': {
      delete: { tags: ['Groups'], summary: 'Remove one group participant', parameters: [accountParameter, groupParameter, pathParameter('participantId'), idempotencyParameter], responses: { '200': commandResponse('Removal reached a terminal state'), '202': commandResponse('Removal is queued'), '409': { description: 'Idempotency conflict' } } },
    },
    '/v1/webhook-endpoints': {
      get: { tags: ['Webhooks'], summary: 'List webhook endpoints', responses: { '200': { description: 'Endpoints' } } },
      post: {
        tags: ['Webhooks'], summary: 'Create a signed webhook endpoint',
        requestBody: jsonBody(object({
          url: { type: 'string', format: 'uri' }, description: { type: 'string' },
          event_types: { type: 'array', items: { type: 'string' }, default: [] },
          account_ids: { type: 'array', items: { type: 'string' }, default: [], description: 'Empty means every tenant connection; connection keys are forced to their assigned connection.' },
        }, ['url'])),
        responses: { '409': { description: 'Another endpoint already delivers to that URL' }, '201': { description: 'Endpoint and one-time signing secret' } },
      },
    },
    '/v1/webhook-event-types': {
      get: { tags: ['Webhooks'], summary: 'List every subscribable normalized event type', responses: { '200': { description: 'Event type catalog' } } },
    },
    '/v1/webhook-endpoints/{endpointId}': {
      get: { tags: ['Webhooks'], summary: 'Get a webhook endpoint', parameters: [endpointParameter], responses: { '200': { description: 'Endpoint' }, '404': { description: 'Not found' } } },
      patch: {
        tags: ['Webhooks'], summary: 'Update URL, description, enabled state, or subscriptions', parameters: [endpointParameter],
        requestBody: jsonBody(object({
          url: { type: 'string', format: 'uri' }, description: { type: ['string', 'null'] }, enabled: { type: 'boolean' },
          event_types: { type: 'array', items: { type: 'string' } }, account_ids: { type: 'array', items: { type: 'string' } },
        })),
        responses: { '200': { description: 'Updated endpoint' }, '404': { description: 'Not found' } },
      },
      delete: { tags: ['Webhooks'], summary: 'Delete a webhook endpoint', parameters: [endpointParameter], responses: { '204': { description: 'Deleted' }, '404': { description: 'Not found' } } },
    },
    '/v1/webhook-endpoints/{endpointId}/rotate-secret': {
      post: {
        tags: ['Webhooks'],
        summary: 'Mint a new signing secret, returned once',
        description:
          'Rotates in place, keeping the endpoint id, its subscriptions and its delivery history. Prefer this over delete-and-recreate, which re-pairs the endpoint to a secret the receiver does not have and fails every delivery with 401. Update the receiver promptly: queued deliveries are signed with the new secret on their next attempt.',
        parameters: [endpointParameter],
        responses: { '200': { description: 'New secret, shown once' }, '404': { description: 'Not found' } },
      },
    },
    '/v1/webhook-deliveries': {
      get: {
        tags: ['Webhooks'],
        summary: 'Filter and paginate webhook deliveries',
        description:
          'Returns delivery diagnostics directly to callers with webhooks:read permission. Inspect lastError for the exact failure, lastStatusCode and lastResponse for the receiver response, and attemptCount/nextAttemptAt for retry progress.',
        parameters: [
          { name: 'endpoint_id', in: 'query', schema: { type: 'string' } }, { name: 'account_id', in: 'query', schema: { type: 'string' } },
          { name: 'type', in: 'query', schema: { type: 'string' } }, { name: 'status', in: 'query', schema: { type: 'string', enum: ['pending', 'processing', 'delivered', 'retrying', 'dead_letter'] } },
          { name: 'before', in: 'query', schema: { type: 'string', format: 'date-time' } }, { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 500, default: 100 } },
        ],
        responses: {
          '200': jsonResponse('Deliveries, failure diagnostics, and pagination cursor', { $ref: '#/components/schemas/WebhookDeliveryPage' }),
        },
      },
    },
    '/v1/webhook-deliveries/{deliveryId}': {
      get: {
        tags: ['Webhooks'],
        summary: 'Inspect one webhook delivery, failure, and full event',
        description:
          'Returns the exact latest delivery error and receiver response plus the complete normalized event payload that was sent.',
        parameters: [deliveryParameter],
        responses: {
          '200': jsonResponse('Delivery diagnostics and full event payload', { $ref: '#/components/schemas/WebhookDeliveryDetail' }),
          '404': { description: 'Not found' },
        },
      },
    },
    '/v1/webhook-deliveries/{deliveryId}/replay': {
      post: { tags: ['Webhooks'], summary: 'Replay a webhook delivery', parameters: [deliveryParameter], responses: { '200': { description: 'Delivery reset to pending' }, '404': { description: 'Not found' } } },
    },
  },
};
