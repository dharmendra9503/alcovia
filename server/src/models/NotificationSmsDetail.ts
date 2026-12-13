import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import sequelize from '#database/index.ts';

/** Exact SMS sent, for a notification with channel = SMS. */
export interface NotificationSmsDetailModel extends Model<
  InferAttributes<NotificationSmsDetailModel>,
  InferCreationAttributes<NotificationSmsDetailModel>
> {
  id: CreationOptional<number>;
  notification_id: number;
  sender_id: string;
  dlt_template_id: string;
  message_text: string;
  sms_part_count: CreationOptional<number>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const NotificationSmsDetail = sequelize.define<NotificationSmsDetailModel>('notification_sms_details', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  notification_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true },
  sender_id: { type: DataTypes.STRING(20), allowNull: false },
  dlt_template_id: { type: DataTypes.STRING(50), allowNull: false },
  message_text: { type: DataTypes.TEXT, allowNull: false },
  sms_part_count: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default NotificationSmsDetail;
