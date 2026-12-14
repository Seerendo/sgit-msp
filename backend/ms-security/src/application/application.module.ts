import { Module } from '@nestjs/common';

import { InfrastructureModule } from '../infrastructure/infrastructure.module';
import { AuthController } from './controllers/auth.controller';
import { UsersController } from './controllers/users.controller';
import { AuthService } from './services/auth.service';
import { PasswordService } from './services/password.service';
import { ProfilesService } from './services/profiles.service';
import { SeedService } from './services/seed.service';
import { UsersService } from './services/users.service';

@Module({
    imports: [InfrastructureModule],
    controllers: [AuthController, UsersController],
    providers: [AuthService, PasswordService, UsersService, ProfilesService, SeedService],
})
export class ApplicationModule {}
