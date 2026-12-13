import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { Channel, DeliveryStatus, ProviderName, RecipientType } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';

/**
 * One message to one person on one channel. Channel-specific content lives in
 * notification_<channel>_details (one-to-one). The row is saved BEFORE the
 * provider is called; `idempotency_key` makes a second send impossible.
 */
export interface NotificationModel extends Model<
  InferAttributes<NotificationModel>,
  InferCreationAttributes<NotificationModel>
> {
  id: CreationOptional<number>;
  student_id: number;
  scheduled_job_id: number | null;
  notification_template_id: number;
  fallback_for_notification_id: number | null;
  recipient_type: RecipientType;
  recipient_address: string;
  channel: Channel;
  provider_name: ProviderName;
  idempotency_key: string;
  delivery_status: CreationOptional<DeliveryStatus>;
  provider_message_id: CreationOptional<string | null>;
  attempt_number: CreationOptional<number>;
  failure_reason: CreationOptional<string | null>;
  sent_at: CreationOptional<Date | null>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const Notification = sequelize.define<NotificationModel>('notifications', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  student_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  scheduled_job_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  notification_template_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  fallback_for_notification_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  recipient_type: { type: DataTypes.STRING(20), allowNull: false },
  recipient_address: { type: DataTypes.STRING(191), allowNull: false },
  channel: { type: DataTypes.STRING(20), allowNull: false },
  provider_name: { type: DataTypes.STRING(30), allowNull: false },
  idempotency_key: { type: DataTypes.STRING(191), allowNull: false, unique: true },
  delivery_status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'PENDING' },
  provider_message_id: { type: DataTypes.STRING(191), allowNull: true, unique: true },
  attempt_number: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
  failure_reason: { type: DataTypes.TEXT, allowNull: true },
  sent_at: { type: DataTypes.DATE, allowNull: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default Notification;
