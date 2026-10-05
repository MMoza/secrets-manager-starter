<?php

namespace App\Doctrine\Types;

use Doctrine\DBAL\Platforms\AbstractPlatform;
use Doctrine\DBAL\Types\DateTimeImmutableType;

/**
 * datetime_immutable con microsegundos en la lectura/escritura.
 *
 * Necesario porque DBAL 4 usa siempre 'Y-m-d H:i:s'
 * (AbstractPlatform::getDateTimeFormatString): aunque la columna sea
 * DATETIME(6), Doctrine trunca los microsegundos al escribir y al leer.
 * Registrado en config/packages/doctrine.yaml bajo el nombre NAME.
 *
 * OJO: NO declara DATETIME(6) en el DDL. La introspección de BD solo ve
 * el tipo base 'datetime' (DATA_TYPE) y lo compara con una declaración
 * 'DATETIME' plana; si emitiéramos '(6)' aquí, schema:validate y
 * migrations:diff entrarían en bucle infinito de migraciones no-op
 * (y el mapping inverso global rompe el storage de doctrine/migrations).
 * Por eso la precisión (6) se aplica a mano en el SQL de las migraciones
 * (MODEL.md D5), mientras este tipo se ocupa de que los µs viajen
 * completos ida y vuelta.
 */
final class DateTimeMicroImmutableType extends DateTimeImmutableType
{
    public const NAME = 'datetime_micro_immutable';

    private const FORMAT = 'Y-m-d H:i:s.u';

    public function convertToDatabaseValue(mixed $value, AbstractPlatform $platform): ?string
    {
        if ($value instanceof \DateTimeInterface) {
            return $value->format(self::FORMAT);
        }

        return parent::convertToDatabaseValue($value, $platform);
    }

    public function convertToPHPValue(mixed $value, AbstractPlatform $platform): ?\DateTimeImmutable
    {
        if ($value === null || $value instanceof \DateTimeImmutable) {
            return $value;
        }

        if (\is_string($value)) {
            $dateTime = \DateTimeImmutable::createFromFormat(self::FORMAT, $value);

            if ($dateTime !== false) {
                return $dateTime;
            }
        }

        return parent::convertToPHPValue($value, $platform);
    }
}
