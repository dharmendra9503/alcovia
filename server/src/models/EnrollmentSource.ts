import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { EnrollmentSourceType } from '@alcovia/shared/statuses.ts';

import sequelize from '#database/index.ts';

/** Ways a student can join (RAZORPAY, ADMIN_TRIAL, …). A new gateway = a new row. */
export interface EnrollmentSourceModel extends Model<
  InferAttributes<EnrollmentSourceModel>,
  InferCreationAttributes<EnrollmentSourceModel>
> {
  id: CreationOptional<number>;
  code: string;
  display_name: string;
  source_type: EnrollmentSourceType;
  is_active: CreationOptional<boolean>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const EnrollmentSource = sequelize.define<EnrollmentSourceModel>('enrollment_sources', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  code: { type: DataTypes.STRING(40), allowNull: false, unique: true },
  display_name: { type: DataTypes.STRING(100), allowNull: false },
  source_type: { type: DataTypes.STRING(20), allowNull: false },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default EnrollmentSource;
