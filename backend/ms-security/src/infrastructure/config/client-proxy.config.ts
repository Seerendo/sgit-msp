import { ConfigModule, ConfigService } from '@nestjs/config';
import { TcpOptions, Transport } from '@nestjs/microservices';

ConfigModule.forRoot({ envFilePath: '.env' });
const config = new ConfigService();

export const clientConfigSecurity: TcpOptions = {
    transport: Transport.TCP,
    options: {
        host: config.get<string>('MS_SECURITY_HOST'),
        port: parseInt(config.get<string>('MS_SECURITY_PORT'), 10),
    },
};
