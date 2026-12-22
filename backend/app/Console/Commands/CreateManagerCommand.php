<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Console\Command;

class CreateManagerCommand extends Command
{
    protected $signature = 'foodie:manager';

    protected $description = 'Create a FOODIE manager account interactively';

    public function handle(): int
    {
        $name = trim((string) $this->ask('Manager name'));
        $email = trim((string) $this->ask('Manager email'));

        if ($name === '' || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            $this->error('Enter a name and a valid email address.');

            return self::FAILURE;
        }

        if (User::query()->where('email', $email)->exists()) {
            $this->error('An account already exists for that email address.');

            return self::FAILURE;
        }

        $password = (string) $this->secret('Password (at least 12 characters)');
        $confirmation = (string) $this->secret('Confirm password');

        if (strlen($password) < 12 || ! hash_equals($password, $confirmation)) {
            $this->error('Passwords must match and contain at least 12 characters.');

            return self::FAILURE;
        }

        User::query()->create([
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'role' => UserRole::Manager,
        ]);

        $this->info("Manager account created for {$email}.");

        return self::SUCCESS;
    }
}
