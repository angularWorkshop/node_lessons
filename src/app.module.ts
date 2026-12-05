import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { BookingsController } from './bookings/bookings.controller.ts';

@Module({
  imports: [
    // TODO: ConfigModule.forRoot({ isGlobal: true, validate: validateEnv })   (из '@nestjs/config')
    // TODO: секрет не должен быть зашит в код. Замени на
    //   JwtModule.registerAsync({
    //     inject: [ConfigService],
    //     useFactory: (config: ConfigService<Env, true>) => ({
    //       secret: config.get('JWT_SECRET', { infer: true }), signOptions: { expiresIn: '15m' },
    //     }),
    //   })
    JwtModule.register({ secret: 'hardcoded-secret-do-not-do-this', signOptions: { expiresIn: '15m' } }),
  ],
  controllers: [BookingsController],
})
export class AppModule {}
