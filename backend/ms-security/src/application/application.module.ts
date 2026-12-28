import { Module } from '@nestjs/common';
import { SecurityController } from './controllers/security.controller';
import { AuthService } from './services/auth.service';
import { ProfileService } from './services/profile.service';
import { UserService } from './services/user.service';

@Module({
    controllers: [SecurityController],
    providers: [AuthService, UserService, ProfileService],
})
export class ApplicationModule {}
