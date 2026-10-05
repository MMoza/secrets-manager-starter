<?php

namespace App\Tests\Service;

use App\Dto\KdfParams;
use App\Service\DevUserMaterialFactory;
use PHPUnit\Framework\TestCase;

/**
 * Vectores compartidos PHP ↔ JS (la regla 4 de ADR-011 extendida en
 * Phase 5): los mismos literales están en los specs gemelos del
 * navegador — derive-master-key.spec.ts y envelope.spec.ts. Si un lado
 * falla junto a su gemelo, las dos implementaciones han dejado de
 * cuadrar y el usuario no podría desenvolver su Vault Key.
 */
final class DevUserMaterialFactoryTest extends TestCase
{
    /** Ruta de cifrado (encKdf). Gémino en core/crypto/derive-master-key.spec.ts. */
    private const VECTOR_SALT = 'ZW5jLWtkZi12ZWN0b3IxNg==';
    private const VECTOR_MASTER_KEY = 'LHTQoZkqrjbXcwQ0sX/pnuaA4nLh3YwDJW0ECZjNrv0=';

    /** Verificador de la ruta de autenticación (authKdf). Gémino en derive-verifier.spec.ts. */
    private const VECTOR_AUTH_SALT = 'MDEyMzQ1Njc4OWFiY2RlZg==';
    private const VECTOR_VERIFIER = '2vFngNy3PoYhRil/oXuBuGtIDzPAtn2u8PLHyAnFeXs=';

    /**
     * Envelope estático sellado con DevUserMaterialFactory::seal: clave
     * e iv fijos (solo para el vector) y texto con acento y símbolo.
     * Gémino en core/crypto/envelope.spec.ts.
     */
    private const VECTOR_KEY_B64 = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=';
    private const VECTOR_IV = 'AAECAwQFBgcICQoL';
    private const VECTOR_CT = 'EWe1b6qX4nLjNfL53plYPcuGZbJkMQzZZcJ5qGYeS/MNRjeNF8iq';
    private const VECTOR_PLAINTEXT = 'Vector interop PHP↔JS';
    private const VECTOR_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    private const VECTOR_VAULT_ID = '11111111-2222-4333-8444-555555555555';

    public function testElVerificadorCoincideConLaDerivacionDelNavegador(): void
    {
        $factory = new DevUserMaterialFactory();

        $verifier = $factory->deriveVerifier('password', new KdfParams(
            salt: self::VECTOR_AUTH_SALT,
            memory: 65536,
            time: 3,
            threads: 1,
        ));

        self::assertSame(self::VECTOR_VERIFIER, $verifier);
    }

    public function testLaMasterKeyDeLaRutaDeCifradoCoincideConLaDelNavegador(): void
    {
        $factory = new DevUserMaterialFactory();

        $masterKey = $factory->deriveMasterKey('password', new KdfParams(
            salt: self::VECTOR_SALT,
            memory: 65536,
            time: 3,
            threads: 1,
        ));

        self::assertSame(self::VECTOR_MASTER_KEY, $masterKey);
    }

    public function testLosAadSonLosMismosLiteralesQueLosDelCliente(): void
    {
        self::assertSame('{"type":"vault_key","v":1}', DevUserMaterialFactory::vaultKeyAad());
        self::assertSame(
            '{"id":"aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee","type":"title","vaultId":"11111111-2222-4333-8444-555555555555","v":1}',
            DevUserMaterialFactory::contentAad(self::VECTOR_ID, 'title', self::VECTOR_VAULT_ID),
        );
    }

    public function testDescifraElEnvelopeEstaticoDelVectorDeInteroperabilidad(): void
    {
        // openssl_appenda el tag al ciphertext (convención del contrato);
        // Web Crypto espera exactamente ese orden, y el spec gemelo del
        // navegador descifra este mismo envelope
        $raw = base64_decode(self::VECTOR_CT, true);
        self::assertNotFalse($raw);
        $ciphertext = substr($raw, 0, -16);
        $tag = substr($raw, -16);

        $plaintext = openssl_decrypt(
            $ciphertext,
            'aes-256-gcm',
            base64_decode(self::VECTOR_KEY_B64, true),
            OPENSSL_RAW_DATA,
            base64_decode(self::VECTOR_IV, true),
            $tag,
            DevUserMaterialFactory::contentAad(self::VECTOR_ID, 'title', self::VECTOR_VAULT_ID),
        );

        self::assertSame(self::VECTOR_PLAINTEXT, $plaintext);
    }
}
