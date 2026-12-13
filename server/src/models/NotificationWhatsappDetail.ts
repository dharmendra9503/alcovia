import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import sequelize from '#database/index.ts';

/** Exact WhatsApp message sent, for a notification with channel = WHATSAPP. */
export interface NotificationWhatsappDetailModel extends Model<
  InferAttributes<NotificationWhatsappDetailModel>,
  InferCreationAttributes<NotificationWhatsappDetailModel>
> {
  id: CreationOptional<number>;
  notification_id: number;
  whatsapp_template_name: string;
  template_language: string;
  template_variables: Record<string, string>;
  rendered_text: string;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const NotificationWhatsappDetail = sequelize.define<NotificationWhatsappDetailModel>('notification_whatsapp_details', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  notification_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true },
  whatsapp_template_name: { type: DataTypes.STRING(100), allowNull: false },
  template_language: { type: DataTypes.STRING(10), allowNull: false },
  template_variables: { type: DataTypes.JSON, allowNull: false },
  rendered_text: { type: DataTypes.TEXT, allowNull: false },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default NotificationWhatsappDetail;
