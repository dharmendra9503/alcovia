import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { DeliveryStatus } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';

/** Every status webhook received from a provider. Append-only (no updated_at). */
export interface NotificationStatusEventModel extends Model<
  InferAttributes<NotificationStatusEventModel>,
  InferCreationAttributes<NotificationStatusEventModel>
> {
  id: CreationOptional<number>;
  notification_id: number;
  provider_event_id: string;
  delivery_status: DeliveryStatus;
  raw_payload: Record<string, unknown>;
  created_at: CreationOptional<Date>;
}

const NotificationStatusEvent = sequelize.define<NotificationStatusEventModel>(
  'notification_status_events',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    notification_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    provider_event_id: { type: DataTypes.STRING(191), allowNull: false, unique: true },
    delivery_status: { type: DataTypes.STRING(20), allowNull: false },
    raw_payload: { type: DataTypes.JSON, allowNull: false },
    created_at: DataTypes.DATE,
  },
  { updatedAt: false }
);

export default NotificationStatusEvent;
