import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { EmailStatus, PhoneStatus } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';

/** The parent who pays and fills in the onboarding form. One parent can have several students. */
export interface ParentModel extends Model<InferAttributes<ParentModel>, InferCreationAttributes<ParentModel>> {
  id: CreationOptional<number>;
  name: string;
  phone: string | null;
  email: string | null;
  phone_status: CreationOptional<PhoneStatus>;
  email_status: CreationOptional<EmailStatus>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const Parent = sequelize.define<ParentModel>('parents', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(150), allowNull: false },
  phone: { type: DataTypes.STRING(20), allowNull: true },
  email: { type: DataTypes.STRING(191), allowNull: true },
  phone_status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'UNKNOWN' },
  email_status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'UNKNOWN' },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default Parent;
