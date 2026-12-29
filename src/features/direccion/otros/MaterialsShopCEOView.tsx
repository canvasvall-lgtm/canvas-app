import { useEffect, useState } from 'react';
import { sbDeleteChecked, sbUpdateChecked } from '../../../core/data/queries';
import { openReceipt } from '../../../core/data/receipts';
import { sb } from '../../../core/supabase';
import { safeFileName } from '../../../domain/files';
import { Field } from '../../../shared/Field';
import { MaterialRequestsView } from '../../comun/MaterialRequestsView';

export function MaterialsShopCEOView() {
  const [savingMat, setSavingMat] = useState(false);
  const [savingItem, setSavingItem] = useState(false);
  const [subtab, setSubtab] = useState('stock');
  const [materials, setMaterials] = useState([]);
  const [supplyList, setSupplyList] = useState([]);
  const [orders, setOrders] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [editingMat, setEditingMat] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  function load() {
    sb.from('materials')
      .select('*')
      .order('category')
      .then(({ data }) => setMaterials(data || []));
    sb.from('class_supply_list')
      .select('*')
      .order('class_name')
      .then(({ data }) => setSupplyList(data || []));
    sb.from('material_orders')
      .select('*')
      .order('created_at', {
        ascending: false,
      })
      .then(({ data }) => setOrders(data || []));
    sb.from('profiles')
      .select('id,display_name')
      .then(({ data }) => setProfiles(data || []));
  }
  useEffect(load, []);
  async function saveMaterial(m) {
    if (savingMat) return;
    setSavingMat(true);
    const toSave = {
      ...m,
    };
    delete toSave.id;
    const { error } = m.id
      ? await sb.from('materials').update(toSave).eq('id', m.id)
      : await sb.from('materials').insert(toSave);
    setSavingMat(false);
    if (error) {
      alert('No se ha podido guardar: ' + error.message);
      return;
    }
    setEditingMat(null);
    load();
  }
  async function uploadPhoto(file, matId) {
    setUploadingPhoto(true);
    const path = `${matId}-${Date.now()}-${safeFileName(file.name)}`;
    const { error } = await sb.storage.from('materials').upload(path, file);
    if (error) {
      setUploadingPhoto(false);
      alert('No se pudo subir la foto: ' + error.message);
      return;
    }
    const { error: updErr } = await sb
      .from('materials')
      .update({
        photo_path: path,
      })
      .eq('id', matId);
    if (updErr) {
      setUploadingPhoto(false);
      alert('La foto se subió, pero no se pudo asociar al material: ' + updErr.message);
      return;
    }
    setEditingMat((prev) =>
      prev
        ? {
            ...prev,
            photo_path: path,
          }
        : prev,
    );
    setUploadingPhoto(false);
    alert('¡Foto subida correctamente!');
    load();
  }
  function photoUrl(path) {
    if (!path) return null;
    return sb.storage.from('materials').getPublicUrl(path).data.publicUrl;
  }
  async function saveItem(it) {
    if (savingItem) return;
    setSavingItem(true);
    const toSave = {
      ...it,
    };
    delete toSave.id;
    const { error } = it.id
      ? await sb.from('class_supply_list').update(toSave).eq('id', it.id)
      : await sb.from('class_supply_list').insert(toSave);
    setSavingItem(false);
    if (error) {
      alert('No se ha podido guardar: ' + error.message);
      return;
    }
    setEditingItem(null);
    load();
  }
  async function deleteItem(id) {
    if (!window.confirm('¿Quitar este material de la lista de esa clase?')) return;
    const { error } = await sbDeleteChecked(sb.from('class_supply_list').delete().eq('id', id));
    if (error) {
      alert('No se ha podido quitar: ' + error.message);
      return;
    }
    load();
  }
  async function markOrderStatus(o, status) {
    if (
      !(await sbUpdateChecked(
        sb
          .from('material_orders')
          .update({
            status,
          })
          .eq('id', o.id),
        'cambiar el estado del pedido',
      ))
    )
      return;
    if (status === 'validated' && o.status !== 'delivered') {
      const mat = materials.find((m) => m.id === o.material_id);
      if (mat)
        await sb
          .from('materials')
          .update({
            stock: Math.max(0, mat.stock - o.quantity),
          })
          .eq('id', mat.id);
    }
    load();
  }
  async function viewProof(path) {
    await openReceipt(['receipts'], path);
  }
  return (
    <div>
      <div
        className="tabs"
        style={{
          marginBottom: 14,
        }}
      >
        <div
          className={'tab ' + (subtab === 'stock' ? 'active' : '')}
          onClick={() => setSubtab('stock')}
        >
          Stock
        </div>
        <div
          className={'tab ' + (subtab === 'lista' ? 'active' : '')}
          onClick={() => setSubtab('lista')}
        >
          Material por clase
        </div>
        <div
          className={'tab ' + (subtab === 'pedidos' ? 'active' : '')}
          onClick={() => setSubtab('pedidos')}
        >
          Pedidos
        </div>
      </div>
      {subtab === 'stock' && (
        <div>
          <button
            className="btn-primary"
            style={{
              marginBottom: 12,
            }}
            onClick={() =>
              setEditingMat({
                category: '',
                brand: '',
                name: '',
                format: '',
                price: 0,
                stock: 0,
                active: true,
              })
            }
          >
            + Nuevo material
          </button>
          {materials.map((m) => (
            <div
              key={m.id}
              className="card"
              style={{
                marginBottom: 8,
                display: 'flex',
                gap: 10,
                alignItems: 'center',
              }}
            >
              {photoUrl(m.photo_path) ? (
                <img
                  src={photoUrl(m.photo_path)}
                  style={{
                    width: 50,
                    height: 50,
                    borderRadius: 8,
                    objectFit: 'cover',
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 50,
                    height: 50,
                    borderRadius: 8,
                    background: 'var(--fondo)',
                  }}
                />
              )}
              <div
                style={{
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontWeight: 700,
                  }}
                >
                  {m.brand ? `${m.brand} · ` : ''}
                  {m.name} {m.format ? `(${m.format})` : ''}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--gris)',
                  }}
                >
                  {m.category} · {m.price}€ · Stock: {m.stock}{' '}
                  {!m.active && <span className="badge badge-bad">Oculto</span>}
                </div>
              </div>
              <button
                className="btn-ghost"
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                }}
                onClick={() => setEditingMat(m)}
              >
                Editar
              </button>
            </div>
          ))}
          {materials.length === 0 && (
            <div className="empty">Todavía no has añadido ningún material.</div>
          )}
        </div>
      )}
      {subtab === 'lista' && (
        <div>
          <button
            className="btn-primary"
            style={{
              marginBottom: 12,
            }}
            onClick={() =>
              setEditingItem({
                class_name: '',
                item_name: '',
                provided_by_academy: false,
                material_id: null,
                notes: '',
              })
            }
          >
            + Añadir a lista
          </button>
          {[...new Set(supplyList.map((i) => i.class_name))].map((cn) => (
            <div
              key={cn}
              className="card"
              style={{
                marginBottom: 10,
              }}
            >
              <div
                style={{
                  fontWeight: 800,
                  color: 'var(--azul-oscuro)',
                  marginBottom: 6,
                }}
              >
                {cn}
              </div>
              {supplyList
                .filter((i) => i.class_name === cn)
                .map((it) => (
                  <div
                    key={it.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '6px 0',
                      borderBottom: '1px solid #EEF2F8',
                    }}
                  >
                    <div
                      style={{
                        fontSize: 13,
                      }}
                    >
                      {it.item_name}{' '}
                      {it.provided_by_academy ? (
                        <span className="badge badge-ok">Lo pedimos aquí</span>
                      ) : (
                        <span className="badge badge-warn">Comprar fuera</span>
                      )}{' '}
                      {it.notes && (
                        <span
                          style={{
                            color: 'var(--gris)',
                          }}
                        >
                          {' '}
                          — {it.notes}
                        </span>
                      )}
                    </div>
                    <div
                      className="row"
                      style={{
                        gap: 4,
                      }}
                    >
                      <button
                        className="btn-ghost"
                        style={{
                          padding: '4px 8px',
                          fontSize: 11,
                        }}
                        onClick={() => setEditingItem(it)}
                      >
                        Editar
                      </button>
                      <button
                        className="btn-ghost"
                        style={{
                          padding: '4px 8px',
                          fontSize: 11,
                        }}
                        onClick={() => deleteItem(it.id)}
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          ))}
          {supplyList.length === 0 && (
            <div className="empty">
              Todavía no has añadido material recomendado a ninguna clase.
            </div>
          )}
        </div>
      )}
      {subtab === 'pedidos' && <MaterialRequestsView viewerName="Dirección" isCEO />}
      {subtab === 'pedidos' && <h4>Compras de alumnas en la tienda</h4>}
      {subtab === 'pedidos' && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Alumno</th>
                <th>Material</th>
                <th>Cant.</th>
                <th>Total</th>
                <th>Pago</th>
                <th>Estado</th>
                <th>Justif.</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const mat = materials.find((m) => m.id === o.material_id);
                const stu = profiles.find((p) => p.id === o.student_id);
                return (
                  <tr key={o.id}>
                    <td>{stu?.display_name || '—'}</td>
                    <td>{mat?.name || '—'}</td>
                    <td>{o.quantity}</td>
                    <td>{o.total_price}€</td>
                    <td>{o.payment_method}</td>
                    <td>
                      {o.status === 'validated' ? (
                        <span className="badge badge-ok">Validado</span>
                      ) : o.status === 'uploaded' ? (
                        <span className="badge badge-warn">Justif. subido</span>
                      ) : o.status === 'delivered' ? (
                        <span className="badge badge-ok">Entregado</span>
                      ) : o.status === 'cancelled' ? (
                        <span className="badge badge-bad">Cancelado</span>
                      ) : (
                        <span className="badge badge-bad">Pendiente</span>
                      )}
                    </td>
                    <td>
                      {o.file_path && (
                        <a
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            viewProof(o.file_path);
                          }}
                        >
                          Ver
                        </a>
                      )}
                    </td>
                    <td>
                      {(o.status === 'uploaded' || o.status === 'pending') && (
                        <button
                          className="btn-secondary"
                          style={{
                            padding: '4px 8px',
                            fontSize: 11,
                          }}
                          onClick={() => markOrderStatus(o, 'validated')}
                        >
                          Validar
                        </button>
                      )}
                      {o.status === 'validated' && (
                        <button
                          className="btn-ghost"
                          style={{
                            padding: '4px 8px',
                            fontSize: 11,
                          }}
                          onClick={() => markOrderStatus(o, 'delivered')}
                        >
                          Entregado
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {editingMat && (
        <div className="modal-bg" onClick={() => setEditingMat(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3
              style={{
                marginTop: 0,
              }}
            >
              {editingMat.id ? 'Editar material' : 'Nuevo material'}
            </h3>
            {editingMat.id && (
              <div
                style={{
                  marginBottom: 10,
                }}
              >
                {photoUrl(editingMat.photo_path) && (
                  <img
                    src={photoUrl(editingMat.photo_path)}
                    style={{
                      width: 80,
                      height: 80,
                      borderRadius: 8,
                      objectFit: 'cover',
                      marginBottom: 6,
                    }}
                  />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    e.target.files[0] && uploadPhoto(e.target.files[0], editingMat.id)
                  }
                  disabled={uploadingPhoto}
                />
              </div>
            )}
            <Field label="Categoría (ej: Blocs, Lápices, Acuarela)">
              <input
                value={editingMat.category}
                onChange={(e) =>
                  setEditingMat({
                    ...editingMat,
                    category: e.target.value,
                  })
                }
              />
            </Field>
            <Field label="Marca">
              <input
                value={editingMat.brand || ''}
                onChange={(e) =>
                  setEditingMat({
                    ...editingMat,
                    brand: e.target.value,
                  })
                }
              />
            </Field>
            <Field label="Nombre">
              <input
                value={editingMat.name}
                onChange={(e) =>
                  setEditingMat({
                    ...editingMat,
                    name: e.target.value,
                  })
                }
              />
            </Field>
            <Field label="Formato (ej: A4, A5)">
              <input
                value={editingMat.format || ''}
                onChange={(e) =>
                  setEditingMat({
                    ...editingMat,
                    format: e.target.value,
                  })
                }
              />
            </Field>
            <div className="row">
              <div className="col">
                <Field label="Precio (€)">
                  <input
                    type="number"
                    value={editingMat.price}
                    onChange={(e) =>
                      setEditingMat({
                        ...editingMat,
                        price: parseFloat(e.target.value),
                      })
                    }
                  />
                </Field>
              </div>
              <div className="col">
                <Field label="Stock disponible">
                  <input
                    type="number"
                    value={editingMat.stock}
                    onChange={(e) =>
                      setEditingMat({
                        ...editingMat,
                        stock: parseInt(e.target.value),
                      })
                    }
                  />
                </Field>
              </div>
            </div>
            <label
              style={{
                display: 'block',
                marginBottom: 10,
              }}
            >
              <input
                type="checkbox"
                style={{
                  width: 'auto',
                }}
                checked={editingMat.active}
                onChange={(e) =>
                  setEditingMat({
                    ...editingMat,
                    active: e.target.checked,
                  })
                }
              />{' '}
              Visible para alumnos
            </label>
            {!editingMat.id && (
              <p
                style={{
                  fontSize: 12,
                  color: 'var(--gris)',
                }}
              >
                Guarda primero el material y luego podrás subirle una foto.
              </p>
            )}
            <div className="row">
              <button className="btn-ghost" onClick={() => setEditingMat(null)}>
                Cancelar
              </button>
              <button
                className="btn-primary"
                disabled={savingMat}
                onClick={() => saveMaterial(editingMat)}
              >
                {savingMat ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
      {editingItem && (
        <div className="modal-bg" onClick={() => setEditingItem(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3
              style={{
                marginTop: 0,
              }}
            >
              Material recomendado
            </h3>
            <Field label="Clase (nombre exacto, ej: Acuarela)">
              <input
                value={editingItem.class_name}
                onChange={(e) =>
                  setEditingItem({
                    ...editingItem,
                    class_name: e.target.value,
                  })
                }
              />
            </Field>
            <Field label="Qué necesita">
              <input
                value={editingItem.item_name}
                onChange={(e) =>
                  setEditingItem({
                    ...editingItem,
                    item_name: e.target.value,
                  })
                }
              />
            </Field>
            <label
              style={{
                display: 'block',
                marginBottom: 10,
              }}
            >
              <input
                type="checkbox"
                style={{
                  width: 'auto',
                }}
                checked={editingItem.provided_by_academy}
                onChange={(e) =>
                  setEditingItem({
                    ...editingItem,
                    provided_by_academy: e.target.checked,
                  })
                }
              />{' '}
              Lo podemos pedir nosotras (vincular a un material del stock)
            </label>
            {editingItem.provided_by_academy && (
              <Field label="Material del stock vinculado">
                <select
                  value={editingItem.material_id || ''}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      material_id: e.target.value ? parseInt(e.target.value) : null,
                    })
                  }
                >
                  <option value="">— Ninguno —</option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.price}€)
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Notas (opcional)">
              <input
                value={editingItem.notes || ''}
                onChange={(e) =>
                  setEditingItem({
                    ...editingItem,
                    notes: e.target.value,
                  })
                }
              />
            </Field>
            <div className="row">
              <button className="btn-ghost" onClick={() => setEditingItem(null)}>
                Cancelar
              </button>
              <button
                className="btn-primary"
                disabled={savingItem}
                onClick={() => saveItem(editingItem)}
              >
                {savingItem ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
