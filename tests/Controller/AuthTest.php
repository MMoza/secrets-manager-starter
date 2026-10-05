<?php

namespace App\Tests\Controller;

use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;

/**
 * Phase 3 — flujo HTTP completo de autenticación contra openapi.yaml:
 * register → prelogin → login → session → logout, más validación,
 * conflictos y rate limiting (la forma en que un llamante real lo usaría).
 */
final class AuthTest extends WebTestCase
{
    private const VERIFIER = 'client-derived-verifier-0123456789abcdef';

    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();

        // Los limiters persisten en cache.rate_limiter (filesystem): sin
        // este clear, dos ejecuciones seguidas compartirían tokens y la
        // suite fallaría con 429 dentro del intervalo de 1 minuto
        static::getContainer()->get('cache.rate_limiter')->clear();
    }

    public function testPreloginReturnsAuthKdfOfRegisteredUser(): void
    {
        $email = $this->uniqueEmail();
        $payload = $this->registerPayload($email);
        self::assertSame(201, $this->postJson('/api/auth/register', $payload)->getStatusCode());

        $response = $this->postJson('/api/auth/prelogin', ['email' => $email]);

        self::assertSame(200, $response->getStatusCode());
        self::assertStringStartsWith('application/json', (string) $response->headers->get('Content-Type'));
        $body = json_decode((string) $response->getContent(), true, 512, JSON_THROW_ON_ERROR);
        self::assertSame($payload['authKdf'], $body['authKdf']);
    }

    public function testPreloginUnknownEmailReturns404Problem(): void
    {
        $response = $this->postJson('/api/auth/prelogin', ['email' => $this->uniqueEmail()]);

        $body = $this->assertProblem($response, 404);
        self::assertNotEmpty($body['detail']);
    }

    public function testRegisterCreatesAccountRejectsDuplicatesAndInvalidData(): void
    {
        $email = $this->uniqueEmail();

        $created = $this->postJson('/api/auth/register', $this->registerPayload($email));
        self::assertSame(201, $created->getStatusCode());
        self::assertSame('', (string) $created->getContent());

        $duplicate = $this->postJson('/api/auth/register', $this->registerPayload($email));
        $body = $this->assertProblem($duplicate, 409);
        self::assertSame('Email already registered', $body['detail']);

        $invalid = $this->postJson('/api/auth/register', $this->registerPayload('not-an-email'));
        $this->assertProblem($invalid, 422);
    }

    public function testRegisterValidatesKdfAndEnvelopeShape(): void
    {
        // Hueco de cascada cerrado en Phase 5: sin #[Assert\Valid] en
        // RegisterRequest, las restricciones de KdfParams/Envelope no se
        // ejecutaban y cualquier JSON pasaba por válido
        $badEnvelope = $this->registerPayload($this->uniqueEmail());
        $badEnvelope['wrappedVaultKey']['v'] = 2;
        $this->assertProblem($this->postJson('/api/auth/register', $badEnvelope), 422);

        $badKdf = $this->registerPayload($this->uniqueEmail());
        $badKdf['authKdf']['salt'] = 'not-base64!!';
        $this->assertProblem($this->postJson('/api/auth/register', $badKdf), 422);

        $missingKdf = $this->registerPayload($this->uniqueEmail());
        unset($missingKdf['encKdf']['memory']);
        $this->assertProblem($this->postJson('/api/auth/register', $missingKdf), 422);
    }

    public function testLoginSessionAndLogoutFlow(): void
    {
        $email = $this->uniqueEmail();
        $payload = $this->registerPayload($email);
        self::assertSame(201, $this->postJson('/api/auth/register', $payload)->getStatusCode());

        $login = $this->postJson('/api/auth/login', ['email' => $email, 'verifier' => self::VERIFIER]);

        self::assertSame(200, $login->getStatusCode(), (string) $login->getContent());
        self::assertStringStartsWith('application/json', (string) $login->headers->get('Content-Type'));
        $body = json_decode((string) $login->getContent(), true, 512, JSON_THROW_ON_ERROR);
        self::assertSame($email, $body['email']);
        self::assertSame($payload['encKdf'], $body['encKdf']);
        self::assertSame($payload['wrappedVaultKey'], $body['wrappedVaultKey']);

        // Nueva cookie de sesión en el login + XSRF-TOKEN emitida antes
        // (en register; no se reemite si ya existe en el request)
        $cookieNames = array_map(static fn ($cookie) => $cookie->getName(), $login->headers->getCookies());
        self::assertNotEmpty(preg_grep('/SESSID$/', $cookieNames));
        self::assertNotNull($this->client->getCookieJar()->get('XSRF-TOKEN'));

        $session = $this->request('GET', '/api/auth/session');
        self::assertSame(200, $session->getStatusCode());
        $sessionBody = json_decode((string) $session->getContent(), true, 512, JSON_THROW_ON_ERROR);
        self::assertSame($email, $sessionBody['email']);
        self::assertSame($payload['wrappedVaultKey'], $sessionBody['wrappedVaultKey']);

        $logout = $this->request('POST', '/api/auth/logout');
        self::assertSame(204, $logout->getStatusCode());
        self::assertSame('', (string) $logout->getContent());

        $afterLogout = $this->request('GET', '/api/auth/session');
        $this->assertProblem($afterLogout, 401);

        // Idempotente: también responde 204 sin sesión (openapi /auth/logout)
        $again = $this->request('POST', '/api/auth/logout');
        self::assertSame(204, $again->getStatusCode());
    }

    public function testLoginWrongVerifierAndUnknownEmailAreIndistinguishable(): void
    {
        $email = $this->uniqueEmail();
        self::assertSame(201, $this->postJson('/api/auth/register', $this->registerPayload($email))->getStatusCode());

        $wrongVerifier = $this->postJson('/api/auth/login', ['email' => $email, 'verifier' => str_repeat('x', 32)]);
        $unknownEmail = $this->postJson('/api/auth/login', ['email' => $this->uniqueEmail(), 'verifier' => str_repeat('x', 32)]);

        $wrongBody = $this->assertProblem($wrongVerifier, 401);
        $unknownBody = $this->assertProblem($unknownEmail, 401);

        // El login NO revela si el email existe (eso solo lo asume prelogin)
        self::assertSame($wrongBody['detail'], $unknownBody['detail']);
    }

    public function testLoginRateLimitReturns429AfterFiveAttempts(): void
    {
        $email = $this->uniqueEmail();
        self::assertSame(201, $this->postJson('/api/auth/register', $this->registerPayload($email))->getStatusCode());

        for ($attempt = 1; $attempt <= 5; ++$attempt) {
            $response = $this->postJson('/api/auth/login', ['email' => $email, 'verifier' => str_repeat('x', 32)]);
            self::assertSame(401, $response->getStatusCode(), "intento {$attempt}");
        }

        // El sexto queda bloqueado aunque la contraseña sea correcta
        $blocked = $this->postJson('/api/auth/login', ['email' => $email, 'verifier' => self::VERIFIER]);
        $this->assertProblem($blocked, 429);
        self::assertNotNull($blocked->headers->get('Retry-After'));
    }

    public function testRegisterRateLimitReturns429AfterFiveAccounts(): void
    {
        for ($attempt = 1; $attempt <= 5; ++$attempt) {
            $response = $this->postJson('/api/auth/register', $this->registerPayload($this->uniqueEmail()));
            self::assertSame(201, $response->getStatusCode(), "registro {$attempt}");
        }

        $blocked = $this->postJson('/api/auth/register', $this->registerPayload($this->uniqueEmail()));
        $this->assertProblem($blocked, 429);
    }

    /** @return array<string, mixed> cuerpo Problem+JSON */
    private function assertProblem(Response $response, int $status): array
    {
        self::assertSame($status, $response->getStatusCode());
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

    private function postJson(string $uri, array $payload): Response
    {
        $this->client->request('POST', $uri, [], [], ['CONTENT_TYPE' => 'application/json'], json_encode($payload));

        return $this->client->getResponse();
    }

    private function uniqueEmail(): string
    {
        return sprintf('phase3-%s@example.com', bin2hex(random_bytes(6)));
    }

    /** @return array<string, mixed> RegisterRequest de openapi.yaml */
    private function registerPayload(string $email, string $verifier = self::VERIFIER): array
    {
        return [
            'email' => $email,
            'authKdf' => ['salt' => base64_encode(random_bytes(16)), 'memory' => 65536, 'time' => 3, 'threads' => 1],
            'verifier' => $verifier,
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
