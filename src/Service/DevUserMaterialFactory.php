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
        // Rutas de derivación independientes: salts distintos (ADR-004)
        $authKdf = $this->newKdf();
        $encKdf = $this->newKdf();

        return new RegisterRequest(
            email: $email,
            authKdf: $authKdf,
            verifier: $this->deriveVerifier($masterPassword, $authKdf),
            encKdf: $encKdf,
            wrappedVaultKey: $this->wrapVaultKey($masterPassword, $encKdf),
        );
    }

    /** Verificador en base64 — el mismo que deriva el navegador. */
    public function deriveVerifier(string $password, KdfParams $kdf): string
    {
        return base64_encode($this->derive($password, $kdf));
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
     * Envuelve una Vault Key aleatoria con la Master Key derivada de la
     * ruta de cifrado. El AAD exacto de wrappedVaultKey se fija en la
     * Phase 6 (ADR-005): aquí se envuelve sin AAD para no tomar una
     * decisión que después haya que migrar.
     */
    private function wrapVaultKey(string $masterPassword, KdfParams $encKdf): Envelope
    {
        $masterKey = $this->derive($masterPassword, $encKdf);
        $iv = random_bytes(12);
        $tag = '';
        $ciphertext = openssl_encrypt(random_bytes(32), 'aes-256-gcm', $masterKey, OPENSSL_RAW_DATA, $iv, $tag);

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
