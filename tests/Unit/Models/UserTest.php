<?php

namespace Tests\Unit;

use App\Models\User;
use App\Models\Role;
use App\Models\Teacher;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use PHPUnit\Framework\TestCase;

class UserTest extends TestCase
{
    /**
     * Test that the User model has the correct fillable attributes.
     */
    public function test_fillable_attributes(): void
    {
        $expectedFillable = [
            'username',
            'acronym',
            'firstname',
            'lastname',
            'email',
            'role_id',
            'personal_password',
            'password'
        ];

        $this->assertEquals($expectedFillable, (new User)->getFillable());
    }

    /**
     * Test that the User model has the correct hidden attributes.
     */
    public function test_hidden_attributes(): void
    {
        $expectedHidden = [
            'password',
            'remember_token',
        ];

        $this->assertEquals($expectedHidden, (new User)->getHidden());
    }

    /**
     * Test the role constants.
     */
    public function test_role_constants(): void
    {
        $this->assertEquals('administrator', User::ROLE_ADMIN);
        $this->assertEquals('reader', User::ROLE_READER);
        $this->assertEquals('extended_reader', User::ROLE_EXTENDED_READER);
    }
}
