import { ConfigModule, ConfigService } from '@nestjs/config';
import { TcpOptions, Transport } from '@nestjs/microservices';

ConfigModule.forRoot({ envFilePath: '.env' });
const config = new ConfigService();

export const clientConfigOrganization: TcpOptions = {
    transport: Transport.TCP,
    options: {
        host: config.get<string>('MS_ORGANIZATION_HOST'),
        port: parseInt(config.get<string>('MS_ORGANIZATION_PORT'), 10),
    },
};
