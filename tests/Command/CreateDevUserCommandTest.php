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
 * Phase 4 — el comando de desarrollo crea un usuario con material de
 * cliente simulado que después puede iniciar sesión por HTTP derivando
 * igual que la SPA; el vector fijo ancla la igualdad Argon2id entre
 * PHP (sodium) y el navegador (hash-wasm).
 */
final class CreateDevUserCommandTest extends WebTestCase
{
    /** Mismo vector que frontend .../core/crypto/derive-verifier.spec.ts */
    private const VECTOR_SALT = 'MDEyMzQ1Njc4OWFiY2RlZg==';
    private const VECTOR_VERIFIER = '2vFngNy3PoYhRil/oXuBuGtIDzPAtn2u8PLHyAnFeXs=';

    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();

        // Misma razón que en AuthTest: los limiters persisten en disco
        static::getContainer()->get('cache.rate_limiter')->clear();
    }

    public function testElVerificadorCoincideConLaDerivacionDelNavegador(): void
    {
        $factory = static::getContainer()->get(DevUserMaterialFactory::class);

        $verifier = $factory->deriveVerifier('password', new KdfParams(
            salt: self::VECTOR_SALT,
            memory: 65536,
            time: 3,
            threads: 1,
        ));

        self::assertSame(self::VECTOR_VERIFIER, $verifier);
    }

    public function testUsuarioCreadoPorElComandoPuedeIniciarSesion(): void
    {
        $email = sprintf('phase4-dev-%s@example.com', bin2hex(random_bytes(6)));
        $password = 'master-password-de-prueba';

        self::assertSame(Command::SUCCESS, $this->executeCommand($email, $password)->getStatusCode());

        // prelogin devuelve los params con los que el navegador deriva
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
        $session = json_decode((string) $login->getContent(), true, 512, JSON_THROW_ON_ERROR);
        self::assertSame($email, $session['email']);
    }

    public function testElComandoRechazaUnEmailYaRegistrado(): void
    {
        $email = sprintf('phase4-dup-%s@example.com', bin2hex(random_bytes(6)));

        self::assertSame(Command::SUCCESS, $this->executeCommand($email, 'master-password-de-prueba')->getStatusCode());
        self::assertSame(Command::FAILURE, $this->executeCommand($email, 'master-password-de-prueba')->getStatusCode());
    }

    private function executeCommand(string $email, string $password): CommandTester
    {
        $application = new Application($this->client->getKernel());
        $tester = new CommandTester($application->find('app:create-dev-user'));
        $tester->execute(['email' => $email, 'password' => $password]);

        return $tester;
    }

    private function postJson(string $uri, array $payload): Response
    {
        $this->client->request('POST', $uri, [], [], ['CONTENT_TYPE' => 'application/json'], json_encode($payload));

        return $this->client->getResponse();
    }
}
