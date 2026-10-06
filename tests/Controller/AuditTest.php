<?php

namespace App\Tests\Controller;

use App\Enum\AuditEventType;
use App\Repository\AuditLogRepository;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;

/**
 * Phase 7 — GET /api/audit contra openapi.yaml, tal como lo usaría un
 * llamante real: 401 sin sesión, los cinco eventos de SECURITY §7,
 * paginación, rangos, aislamiento entre usuarios y — sobre todo — la
 * regla 7 de DOMAIN: el log nunca contiene contenido de secretos.
 */
final class AuditTest extends WebTestCase
{
    private const VERIFIER = 'client-derived-verifier-0123456789abcdef';

    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();

        // Mismo motivo que AuthTest: los limiters persisten entre suites
        static::getContainer()->get('cache.rate_limiter')->clear();
    }

    public function testAuditEndpointRequiresSession(): void
    {
        $this->client->request('GET', '/api/audit');
        $response = $this->client->getResponse();

        self::assertSame(401, $response->getStatusCode());
        self::assertSame('application/problem+json', $response->headers->get('Content-Type'));
    }

    public function testFreshUserSeesExactlyTheirLoginSucceeded(): void
    {
        $this->registerAndLogin($this->uniqueEmail());

        $page = $this->audit();

        // Estructura de AuditLogPage
        self::assertSame(['items', 'page', 'pageSize', 'total'], array_keys($page));
        self::assertSame(1, $page['page']);
        self::assertSame(50, $page['pageSize']);
        self::assertSame(1, $page['total']);

        // Solo el login: register no está en la lista cerrada de SECURITY §7
        $item = $page['items'][0];
        self::assertSame(['id', 'event', 'context', 'ip', 'createdAt'], array_keys($item));
        self::assertSame('LoginSucceeded', $item['event']);
        self::assertIsInt($item['id']);
        self::assertNull($item['context']);
        self::assertNotNull($item['ip']);
        self::assertNotNull($item['createdAt']);
    }

    public function testFailedLoginsAreVisibleForOwnAccountAndAnonymousOtherwise(): void
    {
        $email = $this->uniqueEmail();
        $this->registerAndLogin($email);

        // Verificador incorrecto en cuenta propia → visible en mi log
        $failed = $this->postJson('/api/auth/login', ['email' => $email, 'verifier' => 'wrong-verifier']);
        self::assertSame(401, $failed->getStatusCode());

        $page = $this->audit();
        self::assertSame(2, $page['total']);
        self::assertSame('LoginFailed', $page['items'][0]['event']);
        self::assertNull($page['items'][0]['context']);

        // Email inexistente → fila anónima (user_id NULL, MODEL.md) que
        // este endpoint no devuelve: crece el contador anónimo, no el mío
        $anonymousBefore = $this->anonymousFailedLogins();
        $unknown = $this->postJson('/api/auth/login', ['email' => 'nadie-'.$this->uniqueEmail(), 'verifier' => 'x']);
        self::assertSame(401, $unknown->getStatusCode());
        self::assertSame($anonymousBefore + 1, $this->anonymousFailedLogins());
        self::assertSame(2, $this->audit()['total']);
    }

    public function testSecretLifecycleIsAuditedWithOnlyMetadata(): void
    {
        $this->registerAndLogin($this->uniqueEmail());

        $vaultId = $this->uuid();
        $this->mutate('POST', '/api/vaults', ['id' => $vaultId, 'encryptedName' => $this->envelope()]);

        // Ciphertexts reconocibles: si el audit guardara contenido, saltan
        $titleMarker = 'NEVER-APPEAR-SECRET-TITLE-XYZZY';
        $titleCt = base64_encode($titleMarker);
        $payloadMarker = 'NEVER-APPEAR-PLAIN-PASSWORD-0001';
        $payloadCt = base64_encode($payloadMarker);

        $secretId = $this->uuid();
        $this->mutate('POST', '/api/secrets', [
            'id' => $secretId,
            'vaultId' => $vaultId,
            'folderId' => null,
            'type' => 'password',
            'favorite' => false,
            'encryptedTitle' => $this->envelope($titleCt),
            'encryptedPayload' => $this->envelope($payloadCt),
        ]);

        $this->mutate('PUT', '/api/secrets/'.$secretId, [
            'vaultId' => $vaultId,
            'folderId' => null,
            'type' => 'password',
            'favorite' => true,
            'encryptedTitle' => $this->envelope($titleCt),
            'encryptedPayload' => $this->envelope($payloadCt),
        ]);

        self::assertSame(204, $this->mutate('DELETE', '/api/secrets/'.$secretId)->getStatusCode());

        $this->client->request('GET', '/api/audit');
        $raw = (string) $this->client->getResponse()->getContent();
        $page = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);

        // Los tres eventos, más recientes primero, y el de login debajo
        self::assertSame(
            ['SecretDeleted', 'SecretUpdated', 'SecretCreated', 'LoginSucceeded'],
            array_column($page['items'], 'event'),
        );
        self::assertSame(4, $page['total']);

        // Contexto exacto: {resourceType, resourceId}, nada más
        foreach (\array_slice($page['items'], 0, 3) as $item) {
            self::assertSame('secret', $item['context']['resourceType']);
            self::assertSame($secretId, $item['context']['resourceId']);
            $keys = array_keys($item['context']);
            sort($keys);
            self::assertSame(['resourceId', 'resourceType'], $keys);
        }

        // Regresión de DOMAIN regla 7 / SECURITY §7: ni el plaintext ni
        // los ciphertexts del título o del payload aparecen en la respuesta
        self::assertStringNotContainsString($titleMarker, $raw);
        self::assertStringNotContainsString($payloadMarker, $raw);
        self::assertStringNotContainsString($titleCt, $raw);
        self::assertStringNotContainsString($payloadCt, $raw);
        self::assertStringNotContainsString(str_replace('/', '\\/', $titleCt), $raw);
    }

    public function testPaginationOrdersNewestFirstAndValidatesRanges(): void
    {
        $this->registerAndLogin($this->uniqueEmail());

        $vaultId = $this->uuid();
        $this->mutate('POST', '/api/vaults', ['id' => $vaultId, 'encryptedName' => $this->envelope()]);

        for ($i = 0; $i < 5; ++$i) {
            $this->mutate('POST', '/api/secrets', [
                'id' => $this->uuid(),
                'vaultId' => $vaultId,
                'folderId' => null,
                'type' => 'password',
                'favorite' => false,
                'encryptedTitle' => $this->envelope(),
                'encryptedPayload' => $this->envelope(),
            ]);
        }

        // 6 eventos: 5 SecretCreated + 1 LoginSucceeded
        $first = $this->audit('?page=1&pageSize=2');
        self::assertSame(6, $first['total']);
        self::assertCount(2, $first['items']);
        self::assertSame('SecretCreated', $first['items'][0]['event']);
        self::assertSame('SecretCreated', $first['items'][1]['event']);

        $middle = $this->audit('?page=3&pageSize=2');
        self::assertSame('SecretCreated', $middle['items'][0]['event']);
        self::assertSame('LoginSucceeded', $middle['items'][1]['event']);

        // Página más allá del final: lista vacía, total intacto
        $beyond = $this->audit('?page=4&pageSize=2');
        self::assertSame([], $beyond['items']);
        self::assertSame(6, $beyond['total']);

        // Rangos fuera de tabla → 422 (openapi AuditPageQuery)
        foreach (['?page=0', '?pageSize=0', '?pageSize=101', '?page=abc'] as $query) {
            $this->client->request('GET', '/api/audit'.$query);
            self::assertSame(
                422,
                $this->client->getResponse()->getStatusCode(),
                $query.' → '.(string) $this->client->getResponse()->getContent(),
            );
        }
    }

    public function testUsersOnlySeeTheirOwnEvents(): void
    {
        $userA = $this->uniqueEmail();
        $this->registerAndLogin($userA);

        // A acumula actividad: su login y un intento fallido
        $failed = $this->postJson('/api/auth/login', ['email' => $userA, 'verifier' => 'wrong']);
        self::assertSame(401, $failed->getStatusCode());

        $userB = $this->uniqueEmail();
        $this->registerAndLogin($userB);

        // B solo ve su propio login: ni los eventos de A ni los anónimos
        $pageB = $this->audit();
        self::assertSame(1, $pageB['total']);
        self::assertSame(['LoginSucceeded'], array_column($pageB['items'], 'event'));
    }

    /** @return array<string, mixed> AuditLogPage */
    private function audit(string $query = ''): array
    {
        $this->client->request('GET', '/api/audit'.$query);
        $response = $this->client->getResponse();
        self::assertSame(200, $response->getStatusCode(), (string) $response->getContent());

        return json_decode((string) $response->getContent(), true, 512, JSON_THROW_ON_ERROR);
    }

    private function anonymousFailedLogins(): int
    {
        $repository = static::getContainer()->get(AuditLogRepository::class);

        return \count($repository->findBy(['user' => null, 'event' => AuditEventType::LoginFailed]));
    }

    private function registerAndLogin(string $email): void
    {
        $registered = $this->postJson('/api/auth/register', $this->registerPayload($email));
        self::assertSame(201, $registered->getStatusCode(), (string) $registered->getContent());

        $login = $this->postJson('/api/auth/login', ['email' => $email, 'verifier' => self::VERIFIER]);
        self::assertSame(200, $login->getStatusCode(), (string) $login->getContent());
    }

    private function postJson(string $uri, array $payload): Response
    {
        $this->client->request('POST', $uri, [], [], ['CONTENT_TYPE' => 'application/json'], json_encode($payload));

        return $this->client->getResponse();
    }

    private function mutate(string $method, string $uri, ?array $payload = null): Response
    {
        $xsrf = $this->client->getCookieJar()->get('XSRF-TOKEN');
        $server = [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_XSRF_TOKEN' => (string) $xsrf?->getValue(),
        ];

        $this->client->request($method, $uri, [], [], $server, null === $payload ? null : json_encode($payload));

        return $this->client->getResponse();
    }

    /** @return array<string, mixed> envelope AES-256-GCM de aspecto válido */
    private function envelope(?string $ct = null): array
    {
        return [
            'v' => 1,
            'alg' => 'A256GCM',
            'iv' => base64_encode(random_bytes(12)),
            'ct' => $ct ?? base64_encode(random_bytes(64)),
        ];
    }

    private function uuid(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);

        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
    }

    private function uniqueEmail(): string
    {
        return sprintf('phase7-%s@example.com', bin2hex(random_bytes(6)));
    }

    /** @return array<string, mixed> RegisterRequest de openapi.yaml */
    private function registerPayload(string $email): array
    {
        return [
            'email' => $email,
            'authKdf' => ['salt' => base64_encode(random_bytes(16)), 'memory' => 65536, 'time' => 3, 'threads' => 1],
            'verifier' => self::VERIFIER,
            'encKdf' => ['salt' => base64_encode(random_bytes(16)), 'memory' => 65536, 'time' => 3, 'threads' => 1],
            'wrappedVaultKey' => [
                'v' => 1,
                'alg' => 'A256GCM',
                'iv' => base64_encode(random_bytes(12)),
                'ct' => base64_encode(random_bytes(32)),
            ],
        ];
    }
}
