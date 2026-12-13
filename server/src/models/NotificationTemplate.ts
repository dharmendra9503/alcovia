import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { Channel } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';

/** One template per message type per channel. Content lives in notification_template_<channel>_details. */
export interface NotificationTemplateModel extends Model<
  InferAttributes<NotificationTemplateModel>,
  InferCreationAttributes<NotificationTemplateModel>
> {
  id: CreationOptional<number>;
  template_key: string;
  channel: Channel;
  is_active: CreationOptional<boolean>;
  updated_by_staff_id: number | null;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const NotificationTemplate = sequelize.define<NotificationTemplateModel>('notification_templates', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  template_key: { type: DataTypes.STRING(60), allowNull: false },
  channel: { type: DataTypes.STRING(20), allowNull: false },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  updated_by_staff_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default NotificationTemplate;
