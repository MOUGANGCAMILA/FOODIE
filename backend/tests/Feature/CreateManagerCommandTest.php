<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CreateManagerCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_interactive_command_creates_a_manager_with_a_hashed_password(): void
    {
        $this->artisan('foodie:manager')
            ->expectsQuestion('Manager name', 'FOODIE Manager')
            ->expectsQuestion('Manager email', 'manager@example.test')
            ->expectsQuestion('Password (at least 12 characters)', 'manager-password-123')
            ->expectsQuestion('Confirm password', 'manager-password-123')
            ->expectsOutput('Manager account created for manager@example.test.')
            ->assertExitCode(0);

        $manager = User::query()->where('email', 'manager@example.test')->firstOrFail();
        $this->assertSame(UserRole::Manager, $manager->role);
        $this->assertTrue(Hash::check('manager-password-123', $manager->password));
    }

    public function test_interactive_command_rejects_invalid_or_duplicate_email_and_short_passwords(): void
    {
        $this->artisan('foodie:manager')
            ->expectsQuestion('Manager name', ' ')
            ->expectsQuestion('Manager email', 'not-an-email')
            ->expectsOutput('Enter a name and a valid email address.')
            ->assertExitCode(1);
        $this->assertDatabaseCount('users', 0);

        User::factory()->create(['email' => 'taken@example.test']);
        $this->artisan('foodie:manager')
            ->expectsQuestion('Manager name', 'Duplicate Manager')
            ->expectsQuestion('Manager email', 'taken@example.test')
            ->expectsOutput('An account already exists for that email address.')
            ->assertExitCode(1);

        $this->artisan('foodie:manager')
            ->expectsQuestion('Manager name', 'Another Manager')
            ->expectsQuestion('Manager email', 'another@example.test')
            ->expectsQuestion('Password (at least 12 characters)', 'short')
            ->expectsQuestion('Confirm password', 'short')
            ->expectsOutput('Passwords must match and contain at least 12 characters.')
            ->assertExitCode(1);
        $this->assertDatabaseMissing('users', ['email' => 'another@example.test']);
    }
}
