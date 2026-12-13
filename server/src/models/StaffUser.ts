import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { StaffRole } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';

/** Alcovia employees who use the admin panel: ADMIN, CRO, MENTOR. */
export interface StaffUserModel extends Model<
  InferAttributes<StaffUserModel>,
  InferCreationAttributes<StaffUserModel>
> {
  id: CreationOptional<number>;
  name: string;
  email: string;
  phone: string | null;
  role: StaffRole;
  password_hash: string;
  is_active: CreationOptional<boolean>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const StaffUser = sequelize.define<StaffUserModel>('staff_users', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(150), allowNull: false },
  email: { type: DataTypes.STRING(191), allowNull: false, unique: true },
  phone: { type: DataTypes.STRING(20), allowNull: true },
  role: { type: DataTypes.STRING(20), allowNull: false },
  password_hash: { type: DataTypes.STRING(255), allowNull: false },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default StaffUser;
