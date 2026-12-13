import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import sequelize from '#database/index.ts';

/** Exact email sent, for a notification with channel = EMAIL. */
export interface NotificationEmailDetailModel extends Model<
  InferAttributes<NotificationEmailDetailModel>,
  InferCreationAttributes<NotificationEmailDetailModel>
> {
  id: CreationOptional<number>;
  notification_id: number;
  from_address: string;
  subject: string;
  html_body: string;
  text_body: string;
  bounce_type: CreationOptional<'PERMANENT' | 'TRANSIENT' | null>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const NotificationEmailDetail = sequelize.define<NotificationEmailDetailModel>('notification_email_details', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  notification_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true },
  from_address: { type: DataTypes.STRING(191), allowNull: false },
  subject: { type: DataTypes.STRING(255), allowNull: false },
  html_body: { type: DataTypes.TEXT('medium'), allowNull: false },
  text_body: { type: DataTypes.TEXT, allowNull: false },
  bounce_type: { type: DataTypes.STRING(20), allowNull: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default NotificationEmailDetail;
