import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import sequelize from '#database/index.ts';

/** Email version of a template: subject and bodies with {{placeholders}}. */
export interface NotificationTemplateEmailDetailModel extends Model<
  InferAttributes<NotificationTemplateEmailDetailModel>,
  InferCreationAttributes<NotificationTemplateEmailDetailModel>
> {
  id: CreationOptional<number>;
  notification_template_id: number;
  from_address: string;
  subject: string;
  html_body: string;
  text_body: string;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const NotificationTemplateEmailDetail = sequelize.define<NotificationTemplateEmailDetailModel>(
  'notification_template_email_details',
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
    notification_template_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true },
    from_address: { type: DataTypes.STRING(191), allowNull: false },
    subject: { type: DataTypes.STRING(255), allowNull: false },
    html_body: { type: DataTypes.TEXT('medium'), allowNull: false },
    text_body: { type: DataTypes.TEXT, allowNull: false },
    created_at: DataTypes.DATE,
    updated_at: DataTypes.DATE,
  }
);

export default NotificationTemplateEmailDetail;
