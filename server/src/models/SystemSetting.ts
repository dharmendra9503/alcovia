import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import sequelize from '#database/index.ts';

/**
 * Admin-editable settings. Read and written ONLY through modules/settings
 * (which validates every value); each key is read by one policy function.
 */
export interface SystemSettingModel extends Model<
  InferAttributes<SystemSettingModel>,
  InferCreationAttributes<SystemSettingModel>
> {
  id: CreationOptional<number>;
  setting_key: string;
  setting_value: unknown;
  updated_by_staff_id: number | null;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const SystemSetting = sequelize.define<SystemSettingModel>('system_settings', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  setting_key: { type: DataTypes.STRING(80), allowNull: false, unique: true },
  setting_value: { type: DataTypes.JSON, allowNull: false },
  updated_by_staff_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default SystemSetting;
