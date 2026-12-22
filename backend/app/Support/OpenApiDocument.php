<?php

namespace App\Support;

class OpenApiDocument
{
    /**
     * @return array<string, mixed>
     */
    public function document(): array
    {
        $paths = [
            '/api/health' => ['get' => 'Health check'],
            '/api/store/status' => ['get' => 'Read current restaurant service status'],
            '/api/store/hours' => ['get' => 'Read weekly opening hours'],
            '/api/menu/categories' => ['get' => 'List published categories'],
            '/api/menu/items' => ['get' => 'List published available meals'],
            '/api/menu/items/{slug}' => ['get' => 'Read a published meal'],
            '/api/customer/register' => ['post' => 'Register a customer'],
            '/api/customer/login' => ['post' => 'Authenticate a customer'],
            '/api/customer/forgot-password' => ['post' => 'Send a customer password reset link'],
            '/api/customer/reset-password' => ['post' => 'Reset a customer password'],
            '/api/customer/logout' => ['post' => 'Revoke the current customer token'],
            '/api/customer/me' => ['get' => 'Read the authenticated customer profile'],
            '/api/customer/addresses' => ['get' => 'List customer addresses', 'post' => 'Create a customer address'],
            '/api/customer/addresses/{id}' => ['patch' => 'Update an owned address', 'delete' => 'Delete an owned address'],
            '/api/orders' => ['post' => 'Place a cash-on-delivery order'],
            '/api/customer/orders' => ['get' => 'List customer orders'],
            '/api/customer/orders/{id}' => ['get' => 'Read an owned order and status timeline'],
            '/api/manager/login' => ['post' => 'Authenticate a manager'],
            '/api/manager/forgot-password' => ['post' => 'Send a manager password reset link'],
            '/api/manager/reset-password' => ['post' => 'Reset a manager password'],
            '/api/manager/logout' => ['post' => 'Revoke the current manager token'],
            '/api/manager/me' => ['get' => 'Read the authenticated manager profile'],
            '/api/manager/dashboard' => ['get' => 'Read database-backed dashboard metrics'],
            '/api/manager/menu/items' => ['get' => 'List manager menu items', 'post' => 'Create a menu item'],
            '/api/manager/menu/items/{id}' => ['patch' => 'Update a menu item'],
            '/api/manager/store/hours' => ['put' => 'Replace weekly store hours'],
            '/api/manager/store/status' => ['patch' => 'Update store service state'],
            '/api/manager/orders' => ['get' => 'List and filter orders'],
            '/api/manager/orders/{id}/status' => ['patch' => 'Advance an order status'],
            '/api/customer/assistant/chat' => ['post' => 'Customer assistant, when configured'],
            '/api/manager/assistant/chat' => ['post' => 'Manager assistant, when configured'],
            '/api/openapi.json' => ['get' => 'OpenAPI document'],
        ];

        $documentedPaths = [];
        foreach ($paths as $path => $operations) {
            foreach ($operations as $method => $summary) {
                $operation = [
                    'summary' => $summary,
                    'responses' => [
                        '200' => ['description' => 'Request succeeded.'],
                        '201' => ['description' => 'Resource created.'],
                        '401' => ['description' => 'Authentication required.'],
                        '403' => ['description' => 'Role not authorized.'],
                        '404' => ['description' => 'Resource not found.'],
                        '409' => ['description' => 'Operation conflicts with current state.'],
                        '422' => ['description' => 'Validation failed.'],
                    ],
                ];
                $requiresAuth = (str_contains($path, '/customer/') && ! str_contains($path, '/register') && ! str_contains($path, '/login') && ! str_contains($path, '/forgot-password') && ! str_contains($path, '/reset-password'))
                    || (str_contains($path, '/manager/') && ! str_contains($path, '/login') && ! str_contains($path, '/forgot-password') && ! str_contains($path, '/reset-password'))
                    || $path === '/api/orders';
                $operation['security'] = $requiresAuth ? [['sanctumBearer' => []]] : [];

                if (str_contains($path, '{id}')) {
                    $operation['parameters'][] = [
                        'name' => 'id',
                        'in' => 'path',
                        'required' => true,
                        'schema' => ['type' => 'integer', 'minimum' => 1],
                    ];
                }
                if (str_contains($path, '{slug}')) {
                    $operation['parameters'][] = [
                        'name' => 'slug',
                        'in' => 'path',
                        'required' => true,
                        'schema' => ['type' => 'string', 'pattern' => '^[a-z0-9-]+$'],
                    ];
                }
                foreach ($this->queryParameters($path) as $parameter) {
                    $operation['parameters'][] = $parameter;
                }

                $schema = $this->requestSchema($path, $method);
                if ($schema !== null) {
                    $operation['requestBody'] = [
                        'required' => $schema['required'],
                        'content' => [
                            $schema['media_type'] => [
                                'schema' => ['$ref' => '#/components/schemas/'.$schema['name']],
                            ],
                        ],
                    ];
                }
                if (str_contains($path, '/assistant/')) {
                    $operation['responses']['503'] = ['description' => 'Assistant unavailable.', 'content' => ['application/json' => ['schema' => ['$ref' => '#/components/schemas/AssistantUnavailable']]]];
                }
                if ($path === '/api/health') {
                    $operation['responses']['503'] = ['description' => 'A required service is unavailable.'];
                }

                $documentedPaths[$path][$method] = $operation;
            }
        }

        return [
            'openapi' => '3.1.0',
            'info' => [
                'title' => 'FOODIE API',
                'version' => '1.0.0',
                'description' => 'Bearer-token REST API for customer ordering and manager restaurant operations.',
            ],
            'servers' => [['url' => '/']],
            'components' => [
                'securitySchemes' => [
                    'sanctumBearer' => ['type' => 'http', 'scheme' => 'bearer'],
                ],
                'schemas' => [
                    'ApiError' => [
                        'type' => 'object',
                        'required' => ['error'],
                        'properties' => [
                            'error' => [
                                'type' => 'object',
                                'required' => ['code', 'message'],
                                'properties' => [
                                    'code' => ['type' => 'string'],
                                    'message' => ['type' => 'string'],
                                    'details' => ['type' => 'object'],
                                ],
                            ],
                        ],
                    ],
                    'OrderStatus' => [
                        'type' => 'string',
                        'enum' => ['confirmed', 'preparing', 'ready', 'dispatched', 'delivered', 'cancelled'],
                    ],
                    'AssistantUnavailable' => [
                        'type' => 'object',
                        'required' => ['enabled', 'error'],
                        'properties' => [
                            'enabled' => ['type' => 'boolean', 'const' => false],
                            'error' => ['type' => 'object', 'properties' => ['code' => ['type' => 'string', 'const' => 'assistant_unavailable']]],
                        ],
                    ],
                    'CustomerRegistration' => [
                        'type' => 'object',
                        'required' => ['name', 'email', 'password', 'phone'],
                        'properties' => [
                            'name' => ['type' => 'string', 'maxLength' => 120],
                            'email' => ['type' => 'string', 'format' => 'email'],
                            'password' => ['type' => 'string', 'minLength' => 10],
                            'phone' => ['type' => 'string', 'maxLength' => 40],
                        ],
                        'PasswordResetLinkRequest' => [
                            'type' => 'object',
                            'required' => ['email'],
                            'properties' => ['email' => ['type' => 'string', 'format' => 'email']],
                        ],
                        'PasswordReset' => [
                            'type' => 'object',
                            'required' => ['email', 'token', 'password', 'password_confirmation'],
                            'properties' => [
                                'email' => ['type' => 'string', 'format' => 'email'],
                                'token' => ['type' => 'string'],
                                'password' => ['type' => 'string', 'minLength' => 12],
                                'password_confirmation' => ['type' => 'string', 'minLength' => 12],
                            ],
                        ],
                    ],
                    'Login' => [
                        'type' => 'object',
                        'required' => ['email', 'password'],
                        'properties' => ['email' => ['type' => 'string', 'format' => 'email'], 'password' => ['type' => 'string']],
                    ],
                    'Address' => [
                        'type' => 'object',
                        'required' => ['label', 'address', 'phone'],
                        'properties' => [
                            'label' => ['type' => 'string'],
                            'address' => ['type' => 'string'],
                            'city' => ['type' => 'string'],
                            'phone' => ['type' => 'string'],
                            'delivery_notes' => ['type' => 'string'],
                        ],
                    ],
                    'AddressPatch' => [
                        'type' => 'object',
                        'properties' => [
                            'label' => ['type' => 'string'],
                            'address' => ['type' => 'string'],
                            'city' => ['type' => 'string'],
                            'phone' => ['type' => 'string'],
                            'delivery_notes' => ['type' => 'string'],
                        ],
                    ],
                    'PlaceOrder' => [
                        'type' => 'object',
                        'required' => ['items', 'address_id', 'payment_method'],
                        'properties' => [
                            'items' => ['type' => 'array', 'minItems' => 1, 'items' => ['type' => 'object', 'required' => ['meal_id', 'quantity'], 'properties' => ['meal_id' => ['type' => 'integer'], 'quantity' => ['type' => 'integer', 'minimum' => 1]]]],
                            'address_id' => ['type' => 'integer'],
                            'payment_method' => ['type' => 'string', 'const' => 'cash_on_delivery'],
                            'notes' => ['type' => 'string'],
                        ],
                    ],
                    'MenuItemWrite' => [
                        'type' => 'object',
                        'required' => ['name', 'category_id', 'description', 'price', 'stock', 'image'],
                        'properties' => [
                            'name' => ['type' => 'string'],
                            'category_id' => ['type' => 'string'],
                            'description' => ['type' => 'string'],
                            'price' => ['type' => 'number', 'exclusiveMinimum' => 0],
                            'stock' => ['type' => 'integer', 'minimum' => 0],
                            'published' => ['type' => 'boolean'],
                            'image' => ['type' => 'string', 'format' => 'binary'],
                        ],
                    ],
                    'MenuItemPatch' => [
                        'type' => 'object',
                        'properties' => [
                            'name' => ['type' => 'string'],
                            'category_id' => ['type' => 'string'],
                            'description' => ['type' => 'string'],
                            'price' => ['type' => 'number', 'exclusiveMinimum' => 0],
                            'stock' => ['type' => 'integer', 'minimum' => 0],
                            'published' => ['type' => 'boolean'],
                            'image' => ['type' => 'string', 'format' => 'binary'],
                        ],
                    ],
                    'WeeklyHours' => [
                        'type' => 'object',
                        'required' => ['weekly_hours'],
                        'properties' => [
                            'weekly_hours' => [
                                'type' => 'array',
                                'minItems' => 7,
                                'maxItems' => 7,
                                'items' => ['type' => 'object', 'required' => ['day', 'open', 'close', 'closed'], 'properties' => [
                                    'day' => ['type' => 'string', 'enum' => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']],
                                    'open' => ['type' => 'string', 'format' => 'time'],
                                    'close' => ['type' => 'string', 'format' => 'time'],
                                    'closed' => ['type' => 'boolean'],
                                ]],
                            ],
                        ],
                    ],
                    'StoreStatusWrite' => [
                        'type' => 'object',
                        'required' => ['is_open', 'accepts_orders', 'estimated_delivery_minutes'],
                        'properties' => [
                            'is_open' => ['type' => 'boolean'],
                            'accepts_orders' => ['type' => 'boolean'],
                            'reason' => ['type' => 'string'],
                            'estimated_delivery_minutes' => ['type' => 'integer', 'minimum' => 1, 'maximum' => 240],
                        ],
                    ],
                    'OrderStatusWrite' => [
                        'type' => 'object',
                        'required' => ['status'],
                        'properties' => [
                            'status' => ['$ref' => '#/components/schemas/OrderStatus'],
                            'estimated_delivery_minutes' => ['type' => 'integer', 'minimum' => 1, 'maximum' => 240],
                        ],
                    ],
                    'AssistantRequest' => [
                        'type' => 'object',
                        'required' => ['message'],
                        'properties' => [
                            'message' => ['type' => 'string', 'maxLength' => 2000],
                            'conversation_id' => ['type' => 'string', 'format' => 'uuid'],
                        ],
                    ],
                ],
            ],
            'paths' => $documentedPaths,
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function queryParameters(string $path): array
    {
        $names = match ($path) {
            '/api/menu/items' => ['category', 'search', 'sort', 'page', 'per_page'],
            '/api/customer/orders' => ['page', 'per_page'],
            '/api/manager/dashboard' => ['date_range'],
            '/api/manager/orders' => ['status', 'date', 'search', 'page', 'per_page'],
            default => [],
        };

        return array_map(fn (string $name): array => [
            'name' => $name,
            'in' => 'query',
            'required' => false,
            'schema' => ['type' => in_array($name, ['page', 'per_page'], true) ? 'integer' : 'string'],
        ], $names);
    }

    /**
     * @return array{name: string, media_type: string, required: bool}|null
     */
    private function requestSchema(string $path, string $method): ?array
    {
        return match ([$path, $method]) {
            ['/api/customer/register', 'post'] => ['name' => 'CustomerRegistration', 'media_type' => 'application/json', 'required' => true],
            ['/api/customer/login', 'post'], ['/api/manager/login', 'post'] => ['name' => 'Login', 'media_type' => 'application/json', 'required' => true],
            ['/api/customer/forgot-password', 'post'], ['/api/manager/forgot-password', 'post'] => ['name' => 'PasswordResetLinkRequest', 'media_type' => 'application/json', 'required' => true],
            ['/api/customer/reset-password', 'post'], ['/api/manager/reset-password', 'post'] => ['name' => 'PasswordReset', 'media_type' => 'application/json', 'required' => true],
            ['/api/customer/addresses', 'post'] => ['name' => 'Address', 'media_type' => 'application/json', 'required' => true],
            ['/api/customer/addresses/{id}', 'patch'] => ['name' => 'AddressPatch', 'media_type' => 'application/json', 'required' => false],
            ['/api/orders', 'post'] => ['name' => 'PlaceOrder', 'media_type' => 'application/json', 'required' => true],
            ['/api/manager/menu/items', 'post'] => ['name' => 'MenuItemWrite', 'media_type' => 'multipart/form-data', 'required' => true],
            ['/api/manager/menu/items/{id}', 'patch'] => ['name' => 'MenuItemPatch', 'media_type' => 'multipart/form-data', 'required' => false],
            ['/api/manager/store/hours', 'put'] => ['name' => 'WeeklyHours', 'media_type' => 'application/json', 'required' => true],
            ['/api/manager/store/status', 'patch'] => ['name' => 'StoreStatusWrite', 'media_type' => 'application/json', 'required' => true],
            ['/api/manager/orders/{id}/status', 'patch'] => ['name' => 'OrderStatusWrite', 'media_type' => 'application/json', 'required' => true],
            ['/api/customer/assistant/chat', 'post'], ['/api/manager/assistant/chat', 'post'] => ['name' => 'AssistantRequest', 'media_type' => 'application/json', 'required' => true],
            default => null,
        };
    }
}
