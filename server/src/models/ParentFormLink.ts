import {
  DataTypes,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Model,
} from 'sequelize';

import sequelize from '#database/index.ts';

/** Secure, expiring, single-use link to the parent form. Only the token's SHA-256 hash is stored. */
export interface ParentFormLinkModel extends Model<
  InferAttributes<ParentFormLinkModel>,
  InferCreationAttributes<ParentFormLinkModel>
> {
  id: CreationOptional<number>;
  student_id: number;
  token_hash: string;
  expires_at: Date;
  used_at: CreationOptional<Date | null>;
  revoked_at: CreationOptional<Date | null>;
  created_at: CreationOptional<Date>;
  updated_at: CreationOptional<Date>;
}

const ParentFormLink = sequelize.define<ParentFormLinkModel>('parent_form_links', {
  id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
  student_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  token_hash: { type: DataTypes.CHAR(64), allowNull: false, unique: true },
  expires_at: { type: DataTypes.DATE, allowNull: false },
  used_at: { type: DataTypes.DATE, allowNull: true },
  revoked_at: { type: DataTypes.DATE, allowNull: true },
  created_at: DataTypes.DATE,
  updated_at: DataTypes.DATE,
});

export default ParentFormLink;
