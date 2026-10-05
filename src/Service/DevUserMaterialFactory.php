<?php

namespace App\Service;

use App\Dto\Envelope;
use App\Dto\KdfParams;
use App\Dto\RegisterRequest;

/**
 * Genera el material de registro como lo haría el cliente (ADR-002 a
 * ADR-005), pero en PHP: es la herramienta de desarrollo que permite
 * crear usuarios de prueba mientras no hay UI de registro.
 *
 * El verificador debe producir bytes idénticos a los del navegador
 * (hash-wasm en core/crypto): sodium_crypto_pwhash y argon2id con
 * p = 1 son el mismo algoritmo, y el vector fijo del test de comando
 * ancla esa igualdad en ambos lenguajes.
 *
 * Solo para desarrollo: en ningún caso forma parte del flujo del
 * servidor, que no deriva claves.
 */
final class DevUserMaterialFactory
{
    /** Parámetros del cliente según ADR-004: m = 64 MiB, t = 3, p = 1. */
    private const MEMORY = 65536; // KiB
    private const TIME = 3;
    private const THREADS = 1; // sodium_crypto_pwhash es siempre p = 1

    /** Construye un RegisterRequest completo con material fresco. */
    public function create(string $email, string $masterPassword): RegisterRequest
    {
        return $this->createWithVaultKey($email, $masterPassword)->request;
    }

    /**
     * Igual que create(), pero conservando la Vault Key en claro para
     * que el comando demo pueda sellar el vault de prueba con EXACTAMENTE
     * la misma clave que acaba de envolver (ADR-013, punto 5).
     */
    public function createWithVaultKey(string $email, string $masterPassword): DevUserMaterial
    {
        // Rutas de derivación independientes: salts distintos (ADR-004)
        $authKdf = $this->newKdf();
        $encKdf = $this->newKdf();
        $vaultKey = random_bytes(32);

        $request = new RegisterRequest(
            email: $email,
            authKdf: $authKdf,
            verifier: $this->deriveVerifier($masterPassword, $authKdf),
            encKdf: $encKdf,
            wrappedVaultKey: $this->wrapVaultKey($vaultKey, $masterPassword, $encKdf),
        );

        return new DevUserMaterial($request, $vaultKey);
    }

    /** Verificador en base64 — el mismo que deriva el navegador. */
    public function deriveVerifier(string $password, KdfParams $kdf): string
    {
        return base64_encode($this->derive($password, $kdf));
    }

    /** Master Key en base64 — la misma que deriva el navegador con encKdf. */
    public function deriveMasterKey(string $password, KdfParams $kdf): string
    {
        return base64_encode($this->derive($password, $kdf));
    }

    /**
     * AAD de la envoltura de la Vault Key: espejo byte a byte del
     * VAULT_KEY_AAD del cliente (ADR-012). Si este JSON cambia, el
     * navegador no podrá desenvolver la clave del comando demo.
     */
    public static function vaultKeyAad(): string
    {
        return json_encode(
            ['type' => 'vault_key', 'v' => 1],
            JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE,
        );
    }

    /**
     * AAD de contenido {id, type, vaultId, v} con el mismo orden de
     * claves que buildAad() del cliente (ADR-012). Los flags evitan
     * que PHP escape caracteres que JSON.stringify no escapa.
     */
    public static function contentAad(string $id, string $type, string $vaultId): string
    {
        return json_encode(
            ['id' => $id, 'type' => $type, 'vaultId' => $vaultId, 'v' => 1],
            JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE,
        );
    }

    /**
     * Cifra como el cliente (ADR-005/012): AES-256-GCM, iv aleatorio
     * de 96 bits y el tag de 128 bits appendado al ciphertext, que es
     * lo que espera Web Crypto al descifrar.
     */
    public static function seal(string $plaintext, string $key, string $aad): Envelope
    {
        $iv = random_bytes(12);
        $tag = '';
        $ciphertext = openssl_encrypt($plaintext, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, $aad);

        if (false === $ciphertext) {
            throw new \RuntimeException('No se pudo cifrar el envelope');
        }

        return new Envelope(
            v: 1,
            alg: 'A256GCM',
            iv: base64_encode($iv),
            ct: base64_encode($ciphertext.$tag),
        );
    }

    /** Argon2id determinista con los params dados (salida de 32 bytes). */
    private function derive(string $password, KdfParams $kdf): string
    {
        if (self::THREADS !== $kdf->threads) {
            throw new \InvalidArgumentException(sprintf(
                'Este emisor solo deriva con threads = 1 (recibido: %d)',
                $kdf->threads,
            ));
        }

        $salt = base64_decode($kdf->salt, true);
        if (false === $salt || 16 > \strlen($salt)) {
            throw new \InvalidArgumentException('El salt debe ser base64 de al menos 16 bytes');
        }

        return sodium_crypto_pwhash(
            32,
            $password,
            $salt,
            $kdf->time,
            $kdf->memory * 1024, // m en KiB → bytes
            SODIUM_CRYPTO_PWHASH_ALG_ARGON2ID13,
        );
    }

    private function newKdf(): KdfParams
    {
        return new KdfParams(
            salt: base64_encode(random_bytes(16)),
            memory: self::MEMORY,
            time: self::TIME,
            threads: self::THREADS,
        );
    }

    /**
     * Envuelve la Vault Key con la Master Key de la ruta de cifrado,
     * sellando la envoltura con el AAD fijo de ADR-012: el navegador
     * desenvuelve con ese mismo AAD, así que aquí no puede cambiar.
     */
    private function wrapVaultKey(string $vaultKey, string $masterPassword, KdfParams $encKdf): Envelope
    {
        $masterKey = $this->derive($masterPassword, $encKdf);
        $iv = random_bytes(12);
        $tag = '';
        $ciphertext = openssl_encrypt($vaultKey, 'aes-256-gcm', $masterKey, OPENSSL_RAW_DATA, $iv, $tag, self::vaultKeyAad());

        if (false === $ciphertext) {
            throw new \RuntimeException('No se pudo envolver la Vault Key');
        }

        return new Envelope(
            v: 1,
            alg: 'A256GCM',
            iv: base64_encode($iv),
            // El tag GCM de 128 bits va appendado al ciphertext (openapi)
            ct: base64_encode($ciphertext.$tag),
        );
    }
}
