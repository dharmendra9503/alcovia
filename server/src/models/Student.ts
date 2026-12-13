import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import type { Stage } from '@alcovia/shared/stages.ts';

import sequelize from '#database/index.ts';

/**
 * The centre of the system. `current_stage` must only be changed through
 * moveStudentToStage() (modules/students) so history and jobs stay in sync.
 */
export interface StudentModel extends Model<InferAttributes<StudentModel>, InferCreationAttributes<StudentModel>> {
  id: CreationOptional<number>;
  parent_id: number;
  assigned_cro_id: number | null;
  onboarding_question_set_id: CreationOptional<number | null>;
  name: string;
  phone: string | null;
  current_stage: Stage;
  current_stage_entered_at: Date;
  is_automation_paused: CreationOptional<boolean>;
  app_downloaded_at: CreationOptional<Date | null>;
  first_login_at: CreationOptional<Date | null>;
  onboarding_completed_at: CreationOptional<Date | null>;
  last_active_at: CreationOptional<Date | null>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const Student = sequelize.define<StudentModel>('students', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  parent_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  assigned_cro_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  onboarding_question_set_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  name: { type: DataTypes.STRING(150), allowNull: false },
  phone: { type: DataTypes.STRING(20), allowNull: true },
  current_stage: { type: DataTypes.STRING(40), allowNull: false },
  current_stage_entered_at: { type: DataTypes.DATE, allowNull: false },
  is_automation_paused: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  app_downloaded_at: { type: DataTypes.DATE, allowNull: true },
  first_login_at: { type: DataTypes.DATE, allowNull: true },
  onboarding_completed_at: { type: DataTypes.DATE, allowNull: true },
  last_active_at: { type: DataTypes.DATE, allowNull: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default Student;
