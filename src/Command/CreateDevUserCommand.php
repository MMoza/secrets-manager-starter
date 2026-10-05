<?php

namespace App\Command;

use App\Service\AuthService;
use App\Service\DevUserMaterialFactory;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * Cuenta de prueba para desarrollar el login de la SPA: registra al
 * usuario con material de cliente simulado (DevUserMaterialFactory) y
 * una Master Password que solo se deriva, nunca se guarda.
 */
#[AsCommand(
    name: 'app:create-dev-user',
    description: 'Crea un usuario de prueba con material de cliente simulado (solo desarrollo)',
)]
final class CreateDevUserCommand extends Command
{
    public function __construct(
        private readonly AuthService $auth,
        private readonly DevUserMaterialFactory $material,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addArgument('email', InputArgument::REQUIRED, 'Email de la cuenta')
            ->addArgument('password', InputArgument::REQUIRED, 'Master Password (se deriva, no se almacena)');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $email = (string) $input->getArgument('email');
        $password = (string) $input->getArgument('password');

        if (null !== $this->auth->find($email)) {
            $io->error(sprintf('Ya existe una cuenta para %s', $email));

            return Command::FAILURE;
        }

        if (12 > \strlen($password)) {
            // La política de fuerza solo se valida en cliente (ADR-008)
            $io->warning('La Master Password es más corta que los 12 caracteres de la política');
        }

        try {
            $this->auth->register($this->material->create($email, $password));
        } catch (ConflictHttpException) {
            $io->error(sprintf('Ya existe una cuenta para %s', $email));

            return Command::FAILURE;
        }

        $io->success(sprintf(
            'Usuario %s creado. Entra desde el login de la SPA con esta Master Password.',
            $email,
        ));

        return Command::SUCCESS;
    }
}
