<?php

namespace App\Tests\Command;

use App\Dto\KdfParams;
use App\Service\DevUserMaterialFactory;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;
use Symfony\Component\HttpFoundation\Response;

/**
 * Phase 4/5 — el comando de desarrollo crea un usuario con material de
 * cliente simulado que después puede iniciar sesión por HTTP derivando
 * igual que la SPA, y le monta un vault demo cuyo contenido solo se
 * lee descifrándolo como lo haría el navegador (ADR-012/013).
 * Los vectores PHP ↔ JS viven en tests/Service/DevUserMaterialFactoryTest.
 */
final class CreateDevUserCommandTest extends WebTestCase
{
    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();

        // Misma razón que en AuthTest: los limiters persisten en disco
        static::getContainer()->get('cache.rate_limiter')->clear();
    }

    public function testUsuarioCreadoPorElComandoPuedeIniciarSesion(): void
    {
        $email = sprintf('phase4-dev-%s@example.com', bin2hex(random_bytes(6)));
        $password = 'master-password-de-prueba';

        self::assertSame(Command::SUCCESS, $this->executeCommand($email, $password)->getStatusCode());

        // prelogin devuelve los params con los que el navegador deriva
        $session = $this->login($email, $password);
        self::assertSame($email, $session['email']);
    }

    public function testElComandoRechazaUnEmailYaRegistrado(): void
    {
        $email = sprintf('phase4-dup-%s@example.com', bin2hex(random_bytes(6)));

        self::assertSame(Command::SUCCESS, $this->executeCommand($email, 'master-password-de-prueba')->getStatusCode());
        self::assertSame(Command::FAILURE, $this->executeCommand($email, 'master-password-de-prueba')->getStatusCode());
    }

    /**
     * Flujo completo del vault demo (ADR-013, punto 5): la sesión
     * devuelve el material envuelto, y con la Master Password se
     * desenvuelve la Vault Key y se leen vault, títulos y payloads —
     * exactamente el recorrido que hará la SPA.
     */
    public function testElComandoCreaUnVaultDemoDescifrableComoLoHariaElNavegador(): void
    {
        $email = sprintf('phase5-demo-%s@example.com', bin2hex(random_bytes(6)));
        $password = 'master-password-de-prueba';

        self::assertSame(Command::SUCCESS, $this->executeCommand($email, $password)->getStatusCode());
        $session = $this->login($email, $password);

        // 1) Master Key (encKdf de la sesión) → desenvolver la Vault Key
        $factory = static::getContainer()->get(DevUserMaterialFactory::class);
        $masterKey = base64_decode($factory->deriveMasterKey($password, new KdfParams(
            salt: $session['encKdf']['salt'],
            memory: $session['encKdf']['memory'],
            time: $session['encKdf']['time'],
            threads: $session['encKdf']['threads'],
        )), true);
        self::assertNotFalse($masterKey);

        $vaultKey = $this->decrypt($session['wrappedVaultKey'], $masterKey, DevUserMaterialFactory::vaultKeyAad());
        self::assertSame(32, \strlen($vaultKey));

        // 2) El vault demo y su nombre cifrado
        $this->client->request('GET', '/api/vaults');
        $response = $this->client->getResponse();
        self::assertSame(200, $response->getStatusCode(), (string) $response->getContent());
        $vaults = json_decode((string) $response->getContent(), true, 512, JSON_THROW_ON_ERROR);
        self::assertCount(1, $vaults);

        $vaultId = $vaults[0]['id'];
        self::assertSame('Trabajo', $this->decrypt(
            $vaults[0]['encryptedName'],
            $vaultKey,
            DevUserMaterialFactory::contentAad($vaultId, 'vault_name', $vaultId),
        ));

        // 3) Los 3 secretos: títulos y payloads descifrados
        $this->client->request('GET', '/api/secrets?vaultId='.$vaultId);
        $response = $this->client->getResponse();
        self::assertSame(200, $response->getStatusCode(), (string) $response->getContent());
        $secrets = json_decode((string) $response->getContent(), true, 512, JSON_THROW_ON_ERROR);
        self::assertCount(3, $secrets);

        $byTitle = [];
        $favorites = 0;
        foreach ($secrets as $secret) {
            $title = $this->decrypt(
                $secret['encryptedTitle'],
                $vaultKey,
                DevUserMaterialFactory::contentAad($secret['id'], 'title', $vaultId),
            );
            $payload = json_decode($this->decrypt(
                $secret['encryptedPayload'],
                $vaultKey,
                DevUserMaterialFactory::contentAad($secret['id'], 'payload', $vaultId),
            ), true, 512, JSON_THROW_ON_ERROR);

            $byTitle[$title] = ['type' => $secret['type'], 'payload' => $payload, 'folderId' => $secret['folderId']];
            if ($secret['favorite']) {
                ++$favorites;
            }
        }

        self::assertSame(1, $favorites, 'El password demo debe estar marcado como favorito');
        self::assertSame('password', $byTitle['GitHub personal']['type']);
        self::assertSame('ana@example.com', $byTitle['GitHub personal']['payload']['username']);
        self::assertSame('api_key', $byTitle['Stripe producción']['type']);
        self::assertSame('sk_live_51H0demo', $byTitle['Stripe producción']['payload']['secret']);
        self::assertSame('secure_note', $byTitle['Código del portal']['type']);
        self::assertSame(['notes' => 'Puerta principal: 4821# — timbre 3B'], $byTitle['Código del portal']['payload']);
        foreach ($secrets as $secret) {
            self::assertNull($secret['folderId'], 'El demo no crea carpetas (ADR-013)');
        }
    }

    private function executeCommand(string $email, string $password): CommandTester
    {
        $application = new Application($this->client->getKernel());
        $tester = new CommandTester($application->find('app:create-dev-user'));
        $tester->execute(['email' => $email, 'password' => $password]);

        return $tester;
    }

    /** Login en dos pasos como la SPA (ADR-002/004); devuelve la sesión. */
    private function login(string $email, string $password): array
    {
        $prelogin = $this->postJson('/api/auth/prelogin', ['email' => $email]);
        self::assertSame(200, $prelogin->getStatusCode(), (string) $prelogin->getContent());
        $body = json_decode((string) $prelogin->getContent(), true, 512, JSON_THROW_ON_ERROR);

        $factory = static::getContainer()->get(DevUserMaterialFactory::class);
        $verifier = $factory->deriveVerifier($password, new KdfParams(
            salt: $body['authKdf']['salt'],
            memory: $body['authKdf']['memory'],
            time: $body['authKdf']['time'],
            threads: $body['authKdf']['threads'],
        ));

        $login = $this->postJson('/api/auth/login', ['email' => $email, 'verifier' => $verifier]);
        self::assertSame(200, $login->getStatusCode(), (string) $login->getContent());

        return json_decode((string) $login->getContent(), true, 512, JSON_THROW_ON_ERROR);
    }

    /** Descifra un envelope como el cliente: tag appendado + AAD exacto. */
    private function decrypt(array $envelope, string $key, string $aad): string
    {
        $raw = base64_decode($envelope['ct'], true);
        $iv = base64_decode($envelope['iv'], true);
        self::assertNotFalse($raw);
        self::assertNotFalse($iv);

        $plaintext = openssl_decrypt(
            substr($raw, 0, -16),
            'aes-256-gcm',
            $key,
            OPENSSL_RAW_DATA,
            $iv,
            substr($raw, -16),
            $aad,
        );
        self::assertIsString($plaintext, 'El envelope no se pudo descifrar con el AAD esperado');

        return $plaintext;
    }

    private function postJson(string $uri, array $payload): Response
    {
        $this->client->request('POST', $uri, [], [], ['CONTENT_TYPE' => 'application/json'], json_encode($payload));

        return $this->client->getResponse();
    }
}
