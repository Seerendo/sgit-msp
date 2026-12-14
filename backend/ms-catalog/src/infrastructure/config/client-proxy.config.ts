import { ConfigModule, ConfigService } from '@nestjs/config';
import { TcpOptions, Transport } from '@nestjs/microservices';

ConfigModule.forRoot({ envFilePath: '.env' });
const config = new ConfigService();

export const clientConfigCatalog: TcpOptions = {
    transport: Transport.TCP,
    options: {
        host: config.get<string>('MS_CATALOG_HOST'),
        port: parseInt(config.get<string>('MS_CATALOG_PORT'), 10),
    },
};
