import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import sequelize from '#database/index.ts';

/**
 * WhatsApp version of a template: the Meta-approved template name, which of our
 * values goes into each numbered slot, and the approved text (for previews).
 */
export interface NotificationTemplateWhatsappDetailModel extends Model<
  InferAttributes<NotificationTemplateWhatsappDetailModel>,
  InferCreationAttributes<NotificationTemplateWhatsappDetailModel>
> {
  id: CreationOptional<number>;
  notification_template_id: number;
  whatsapp_template_name: string;
  template_language: string;
  variable_mapping: Record<string, string>;
  preview_text: string;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const NotificationTemplateWhatsappDetail = sequelize.define<NotificationTemplateWhatsappDetailModel>(
  'notification_template_whatsapp_details',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    notification_template_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true },
    whatsapp_template_name: { type: DataTypes.STRING(100), allowNull: false },
    template_language: { type: DataTypes.STRING(10), allowNull: false },
    variable_mapping: { type: DataTypes.JSON, allowNull: false },
    preview_text: { type: DataTypes.TEXT, allowNull: false },
    created_at: DataTypes.DATE,
    updated_at: DataTypes.DATE,
  }
);

export default NotificationTemplateWhatsappDetail;
