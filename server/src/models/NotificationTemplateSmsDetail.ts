import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import sequelize from '#database/index.ts';

/** SMS version of a template: DLT-registered sender + template ID, text with {{placeholders}}. */
export interface NotificationTemplateSmsDetailModel extends Model<
  InferAttributes<NotificationTemplateSmsDetailModel>,
  InferCreationAttributes<NotificationTemplateSmsDetailModel>
> {
  id: CreationOptional<number>;
  notification_template_id: number;
  sender_id: string;
  dlt_template_id: string;
  message_text: string;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const NotificationTemplateSmsDetail = sequelize.define<NotificationTemplateSmsDetailModel>(
  'notification_template_sms_details',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    notification_template_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true },
    sender_id: { type: DataTypes.STRING(20), allowNull: false },
    dlt_template_id: { type: DataTypes.STRING(50), allowNull: false },
    message_text: { type: DataTypes.TEXT, allowNull: false },
    created_at: DataTypes.DATE,
    updated_at: DataTypes.DATE,
  }
);

export default NotificationTemplateSmsDetail;
