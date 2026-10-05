<?php

namespace App\Tests\Controller;

use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;

/**
 * Phase 5 — flujo HTTP completo de vaults, carpetas y secretos contra
 * openapi.yaml, tal como lo usaría un llamante real: sesión, CSRF en
 * mutaciones, validación de envelopes y aislamiento entre usuarios.
 */
final class VaultTest extends WebTestCase
{
    private const VERIFIER = 'client-derived-verifier-0123456789abcdef';

    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();

        // Mismo motivo que AuthTest: los limiters persisten entre suites
        static::getContainer()->get('cache.rate_limiter')->clear();
    }

    public function testVaultCrudRequiresCsrfAndValidatesInput(): void
    {
        $this->registerAndLogin($this->uniqueEmail());

        $vaultId = $this->uuid();
        $payload = ['id' => $vaultId, 'encryptedName' => $this->envelope()];

        // Mutación autenticada sin cabecera X-XSRF-TOKEN (ADR-008/CSRF
        // sobre una mutación real, pendiente desde Phase 3)
        $withoutXsrf = $this->mutate('POST', '/api/vaults', $payload, withXsrf: false);
        $this->assertProblem($withoutXsrf, 403);

        $created = $this->mutate('POST', '/api/vaults', $payload);
        self::assertSame(201, $created->getStatusCode(), (string) $created->getContent());
        $body = $this->decode($created);
        self::assertSame($vaultId, $body['id']);
        self::assertSame($payload['encryptedName'], $body['encryptedName']);
        self::assertMatchesRegularExpression('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/', $body['createdAt']);

        $list = $this->decode($this->request('GET', '/api/vaults'));
        self::assertContains($vaultId, array_column($list, 'id'));

        $fetched = $this->decode($this->request('GET', '/api/vaults/'.$vaultId));
        self::assertSame($payload['encryptedName'], $fetched['encryptedName']);

        $this->assertProblem($this->request('GET', '/api/vaults/'.$this->uuid()), 404);
        $this->assertProblem($this->request('GET', '/api/vaults/not-a-uuid'), 404);

        // openapi: 422 ante ids, envelopes o estructura inválidos
        $this->assertProblem($this->mutate('POST', '/api/vaults', ['id' => 'no-uuid', 'encryptedName' => $this->envelope()]), 422);
        $this->assertProblem($this->mutate('POST', '/api/vaults', ['id' => $this->uuid()]), 422);
        $this->assertProblem($this->mutate('POST', '/api/vaults', ['id' => $this->uuid(), 'encryptedName' => $this->envelope(v: 2)]), 422);

        // Id de cliente duplicado: 422 sin revelar a quién pertenece
        $this->assertProblem($this->mutate('POST', '/api/vaults', $payload), 422);
    }

    public function testOtherUsersResourcesAreNotFoundNotForbidden(): void
    {
        $ownerEmail = $this->uniqueEmail();
        $this->registerAndLogin($ownerEmail);

        $vaultId = $this->uuid();
        $folderId = $this->uuid();
        $this->mutate('POST', '/api/vaults', ['id' => $vaultId, 'encryptedName' => $this->envelope()]);
        $this->mutate('POST', '/api/folders', ['id' => $folderId, 'vaultId' => $vaultId, 'encryptedName' => $this->envelope()]);

        // Cambio de identidad: el login de B sustituye la cookie de sesión
        $this->registerAndLogin($this->uniqueEmail());

        $this->assertProblem($this->request('GET', '/api/vaults/'.$vaultId), 404);
        $this->assertProblem($this->request('GET', '/api/secrets?vaultId='.$vaultId), 404);
        $this->assertProblem($this->request('GET', '/api/folders?vaultId='.$vaultId), 404);
        $this->assertProblem($this->mutate('POST', '/api/secrets', [
            'id' => $this->uuid(),
            'vaultId' => $vaultId,
            'folderId' => null,
            'type' => 'password',
            'favorite' => false,
            'encryptedTitle' => $this->envelope(),
            'encryptedPayload' => $this->envelope(),
        ]), 404);
        $this->assertProblem($this->mutate('POST', '/api/folders', ['id' => $this->uuid(), 'vaultId' => $vaultId, 'encryptedName' => $this->envelope()]), 404);

        // Y la lista de B sigue vacía: el scope es por usuario
        self::assertSame([], $this->decode($this->request('GET', '/api/vaults')));
    }

    public function testSecretAndFolderLifecycle(): void
    {
        $this->registerAndLogin($this->uniqueEmail());

        $vaultId = $this->uuid();
        $folderId = $this->uuid();
        $otherVaultId = $this->uuid();
        $this->mutate('POST', '/api/vaults', ['id' => $vaultId, 'encryptedName' => $this->envelope()]);
        $this->mutate('POST', '/api/vaults', ['id' => $otherVaultId, 'encryptedName' => $this->envelope()]);

        // Carpeta: 201 y rename 200 con el nombre nuevo cifrado
        $folderEnvelope = $this->envelope();
        $folder = $this->decode($this->mutate('POST', '/api/folders', ['id' => $folderId, 'vaultId' => $vaultId, 'encryptedName' => $folderEnvelope]));
        self::assertSame($folderId, $folder['id']);
        self::assertSame($vaultId, $folder['vaultId']);

        $renamedEnvelope = $this->envelope();
        $renamed = $this->decode($this->mutate('PUT', '/api/folders/'.$folderId, ['encryptedName' => $renamedEnvelope]));
        self::assertSame($renamedEnvelope, $renamed['encryptedName']);

        // Secreto en la raíz (folderId null) con la forma de openapi
        $rootId = $this->uuid();
        $secret = $this->decode($this->mutate('POST', '/api/secrets', [
            'id' => $rootId,
            'vaultId' => $vaultId,
            'folderId' => null,
            'type' => 'password',
            'favorite' => false,
            'encryptedTitle' => $this->envelope(),
            'encryptedPayload' => $this->envelope(),
        ]));
        self::assertSame($rootId, $secret['id']);
        self::assertNull($secret['folderId']);
        self::assertSame('password', $secret['type']);
        self::assertFalse($secret['favorite']);

        // Secreto dentro de la carpeta
        $insideId = $this->uuid();
        $this->mutate('POST', '/api/secrets', [
            'id' => $insideId,
            'vaultId' => $vaultId,
            'folderId' => $folderId,
            'type' => 'api_key',
            'favorite' => true,
            'encryptedTitle' => $this->envelope(),
            'encryptedPayload' => $this->envelope(),
        ]);

        $list = $this->decode($this->request('GET', '/api/secrets?vaultId='.$vaultId));
        self::assertCount(2, $list);

        // Listados sin vaultId o con formato inválido: 422
        $this->assertProblem($this->request('GET', '/api/secrets'), 422);
        $this->assertProblem($this->request('GET', '/api/secrets?vaultId=no-uuid'), 422);

        // Reemplazo completo: favorito, tipo y cambio de carpeta (sin
        // re-cifrado: mover de carpeta no cambia el AAD)
        $updated = $this->decode($this->mutate('PUT', '/api/secrets/'.$insideId, [
            'vaultId' => $vaultId,
            'folderId' => null,
            'type' => 'credential',
            'favorite' => false,
            'encryptedTitle' => $this->envelope(),
            'encryptedPayload' => $this->envelope(),
        ]));
        self::assertFalse($updated['favorite']);
        self::assertSame('credential', $updated['type']);
        self::assertNull($updated['folderId']);

        // folderId que no cuelga del vault declarado: 422
        $foreignFolderId = $this->uuid();
        $this->mutate('POST', '/api/folders', ['id' => $foreignFolderId, 'vaultId' => $otherVaultId, 'encryptedName' => $this->envelope()]);
        $this->assertProblem($this->mutate('PUT', '/api/secrets/'.$insideId, [
            'vaultId' => $vaultId,
            'folderId' => $foreignFolderId,
            'type' => 'password',
            'favorite' => false,
            'encryptedTitle' => $this->envelope(),
            'encryptedPayload' => $this->envelope(),
        ]), 422);

        // Tipo fuera del enum y vault inexistente: 422 y 404
        $this->assertProblem($this->mutate('PUT', '/api/secrets/'.$insideId, [
            'vaultId' => $vaultId,
            'folderId' => null,
            'type' => 'not-a-type',
            'favorite' => false,
            'encryptedTitle' => $this->envelope(),
            'encryptedPayload' => $this->envelope(),
        ]), 422);
        $this->assertProblem($this->mutate('PUT', '/api/secrets/'.$insideId, [
            'vaultId' => $this->uuid(),
            'folderId' => null,
            'type' => 'password',
            'favorite' => false,
            'encryptedTitle' => $this->envelope(),
            'encryptedPayload' => $this->envelope(),
        ]), 404);

        // Borrar la carpeta devuelve sus secretos a la raíz (MODEL D3):
        // el secreto sigue existiendo, con folderId a null
        $this->mutate('PUT', '/api/secrets/'.$insideId, [
            'vaultId' => $vaultId,
            'folderId' => $folderId,
            'type' => 'api_key',
            'favorite' => true,
            'encryptedTitle' => $this->envelope(),
            'encryptedPayload' => $this->envelope(),
        ]);
        self::assertSame(204, $this->mutate('DELETE', '/api/folders/'.$folderId)->getStatusCode());

        $orphan = $this->decode($this->request('GET', '/api/secrets/'.$insideId));
        self::assertNull($orphan['folderId']);
        self::assertSame([], $this->decode($this->request('GET', '/api/folders?vaultId='.$vaultId)));

        // Borrado explícito de secretos (DOMAIN regla 6) e idempotencia 404
        self::assertSame(204, $this->mutate('DELETE', '/api/secrets/'.$rootId)->getStatusCode());
        $this->assertProblem($this->request('GET', '/api/secrets/'.$rootId), 404);
        $this->assertProblem($this->mutate('DELETE', '/api/secrets/'.$rootId), 404);
        $this->assertProblem($this->mutate('DELETE', '/api/folders/'.$folderId), 404);
    }

    public function testApiRejectsAnonymousRequests(): void
    {
        // Antes de iniciar sesión: el firewall responde 401 (JsonEntryPoint)
        $this->assertProblem($this->request('GET', '/api/vaults'), 401);
        $this->assertProblem($this->mutate('POST', '/api/vaults', ['id' => $this->uuid(), 'encryptedName' => $this->envelope()]), 401);
    }

    /** @return array<string, mixed> cuerpo Problem+JSON */
    private function assertProblem(Response $response, int $status): array
    {
        self::assertSame($status, $response->getStatusCode(), (string) $response->getContent());
        self::assertStringStartsWith('application/problem+json', (string) $response->headers->get('Content-Type'));

        $body = json_decode((string) $response->getContent(), true, 512, JSON_THROW_ON_ERROR);
        self::assertSame($status, $body['status']);
        self::assertArrayHasKey('title', $body);
        self::assertArrayHasKey('detail', $body);

        return $body;
    }

    private function request(string $method, string $uri): Response
    {
        $this->client->request($method, $uri);

        return $this->client->getResponse();
    }

    private function mutate(string $method, string $uri, ?array $payload = null, bool $withXsrf = true): Response
    {
        $server = ['CONTENT_TYPE' => 'application/json'];

        if ($withXsrf) {
            $xsrf = $this->client->getCookieJar()->get('XSRF-TOKEN');
            $server['HTTP_X_XSRF_TOKEN'] = (string) $xsrf?->getValue();
        }

        $this->client->request($method, $uri, [], [], $server, null === $payload ? null : json_encode($payload));

        return $this->client->getResponse();
    }

    private function decode(Response $response): array
    {
        self::assertStringStartsWith('application/json', (string) $response->headers->get('Content-Type'));

        return json_decode((string) $response->getContent(), true, 512, JSON_THROW_ON_ERROR);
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

    /** @return array<string, mixed> envelope AES-256-GCM de aspecto válido */
    private function envelope(int $v = 1): array
    {
        return [
            'v' => $v,
            'alg' => 'A256GCM',
            'iv' => base64_encode(random_bytes(12)),
            'ct' => base64_encode(random_bytes(64)),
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
        return sprintf('phase5-%s@example.com', bin2hex(random_bytes(6)));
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
